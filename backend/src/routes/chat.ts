import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../db/supabase';
import { retrieveRelevantChunks, buildSystemPrompt, getConversationHistory } from '../services/rag.service';
import { generateResponse } from '../services/claude.service';
import { evaluateEscalation, createTicketFromConversation, getEscalationMessage } from '../services/escalation.service';
import { registerSSE, unregisterSSE, pushSSEMessage } from '../utils/sse-manager';
import { requireWidgetAuth, signWidgetToken } from './auth';

const startSessionSchema = z.object({
  client_id: z.string().uuid(),
  session_id: z.string().min(1),
  user_id: z.string().optional(),
  user_email: z.string().email().optional(),
});

const chatMessageSchema = z.object({
  message: z.string().min(1).max(4000),
});

export async function chatRoutes(fastify: FastifyInstance): Promise<void> {
  // POST /api/v1/chat/session — start a session, get JWT + conversation_id
  fastify.post('/session', async (request, reply) => {
    const body = startSessionSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { client_id, session_id, user_id, user_email } = body.data;

    // Validate tenant exists
    const { data: tenant } = await supabaseAdmin
      .from('tenants')
      .select('id')
      .eq('id', client_id)
      .single();

    if (!tenant) return reply.status(404).send({ error: 'Invalid client_id' });

    // Validate origin against allowed domains
    const { data: widgetConfig } = await supabaseAdmin
      .from('widget_configs')
      .select('allowed_domains')
      .eq('tenant_id', client_id)
      .single();

    const origin = request.headers.origin ?? '';
    const allowed: string[] = widgetConfig?.allowed_domains ?? [];
    if (allowed.length > 0 && !allowed.some((d: string) => origin.includes(d))) {
      return reply.status(403).send({ error: 'Origin not allowed' });
    }

    // Find or create active widget conversation for this session
    let conversationId: string;

    const { data: existing } = await supabaseAdmin
      .from('conversations')
      .select('id')
      .eq('tenant_id', client_id)
      .eq('session_id', session_id)
      .eq('status', 'active')
      .maybeSingle();

    if (existing) {
      conversationId = existing.id as string;
    } else {
      const { data: created, error } = await supabaseAdmin
        .from('conversations')
        .insert({
          tenant_id: client_id,
          channel: 'widget',
          session_id,
          user_identifier: user_id,
          status: 'active',
        })
        .select('id')
        .single();

      if (error || !created) return reply.status(500).send({ error: 'Failed to create conversation' });
      conversationId = created.id as string;
    }

    const token = signWidgetToken({
      tenant_id: client_id,
      session_id,
      conversation_id: conversationId,
    });

    return reply.send({ token, conversation_id: conversationId });
  });

  // GET /api/v1/chat/config?client_id=xxx — public widget config
  fastify.get('/config', async (request, reply) => {
    const { client_id } = request.query as { client_id?: string };
    if (!client_id) return reply.status(400).send({ error: 'client_id required' });

    const { data } = await supabaseAdmin
      .from('widget_configs')
      .select('primary_color, bot_name, welcome_message, placeholder_text, position')
      .eq('tenant_id', client_id)
      .single();

    if (!data) return reply.status(404).send({ error: 'Widget not found' });
    return reply.send(data);
  });

  // POST /api/v1/chat/message — send a message (authenticated)
  fastify.post('/message', { preHandler: requireWidgetAuth }, async (request, reply) => {
    const body = chatMessageSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { tenant_id, conversation_id } = request.widgetPayload!;
    const { message } = body.data;

    // Check conversation is not escalated
    const { data: conv } = await supabaseAdmin
      .from('conversations')
      .select('status')
      .eq('id', conversation_id)
      .single();

    if (conv?.status === 'escalated') {
      // Save user message and let agent handle it
      await supabaseAdmin.from('messages').insert({
        conversation_id,
        tenant_id,
        role: 'user',
        content: message,
      });
      return reply.send({ message: 'Your message has been sent to the agent.', escalated: true });
    }

    // Save user message
    await supabaseAdmin.from('messages').insert({
      conversation_id,
      tenant_id,
      role: 'user',
      content: message,
    });

    // Get conversation history + message count
    const history = await getConversationHistory(conversation_id);
    const messageCount = history.length;

    // RAG retrieval
    const { chunks, topScore } = await retrieveRelevantChunks(tenant_id, message);
    const systemPrompt = await buildSystemPrompt(tenant_id, chunks);

    // Check if tenant has any documents (affects escalation logic)
    const { count: docCount } = await supabaseAdmin
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenant_id)
      .eq('status', 'ready');
    const hasDocuments = (docCount ?? 0) > 0;

    // Generate bot response
    const botMessages = [
      ...history.slice(-10),
      { role: 'user' as const, content: message },
    ];

    const { text: botText, inputTokens, outputTokens } = await generateResponse({
      system: systemPrompt,
      messages: botMessages,
    });

    // Check escalation
    const { shouldEscalate, reason } = evaluateEscalation({
      userMessage: message,
      botResponse: botText,
      topRagScore: topScore,
      hasDocuments,
      messageCount,
    });

    // Save bot message
    await supabaseAdmin.from('messages').insert({
      conversation_id,
      tenant_id,
      role: 'assistant',
      content: botText,
      sources: chunks.map((c) => ({
        chunk_id: c.id,
        document_name: (c.metadata as any).filename ?? '',
        similarity: c.similarity,
      })),
      tokens_used: inputTokens + outputTokens,
    });

    if (shouldEscalate) {
      const ticketId = await createTicketFromConversation(
        tenant_id,
        conversation_id,
        reason!,
        [...history, { role: 'user', content: message }, { role: 'assistant', content: botText }]
      );

      const escalationMsg = getEscalationMessage(ticketId);
      await supabaseAdmin.from('messages').insert({
        conversation_id,
        tenant_id,
        role: 'assistant',
        content: escalationMsg,
      });

      return reply.send({
        message: botText,
        escalation_message: escalationMsg,
        escalated: true,
        ticket_id: ticketId,
      });
    }

    return reply.send({ message: botText, escalated: false });
  });

  // GET /api/v1/chat/stream — SSE connection for agent push messages
  fastify.get('/stream', { preHandler: requireWidgetAuth }, async (request, reply) => {
    const { conversation_id } = request.widgetPayload!;

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.setHeader('X-Accel-Buffering', 'no');
    reply.raw.flushHeaders();

    registerSSE(conversation_id, reply);

    // Send initial connected event
    reply.raw.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

    // Heartbeat every 25 seconds
    const heartbeat = setInterval(() => {
      try {
        reply.raw.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    request.raw.on('close', () => {
      clearInterval(heartbeat);
      unregisterSSE(conversation_id);
    });

    // Keep connection open
    await new Promise<void>((resolve) => request.raw.on('close', resolve));
  });
}
