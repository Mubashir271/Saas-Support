import type { FastifyInstance } from 'fastify';
import { createHmac } from 'crypto';
import { env } from '../../config/env';
import { supabaseAdmin } from '../../db/supabase';
import { retrieveRelevantChunks, buildSystemPrompt, getConversationHistory } from '../../services/rag.service';
import { generateResponse } from '../../services/claude.service';
import { evaluateEscalation, createTicketFromConversation, getEscalationMessage } from '../../services/escalation.service';
import { sendWhatsAppMessage, markMessageRead } from '../../services/whatsapp.service';

interface WhatsAppMessage {
  id: string;
  from: string;
  type: string;
  text?: { body: string };
}

interface WhatsAppWebhookBody {
  object: string;
  entry: Array<{
    changes: Array<{
      value: {
        metadata: { phone_number_id: string };
        messages?: WhatsAppMessage[];
        contacts?: Array<{ profile?: { name?: string } }>;
      };
    }>;
  }>;
}

export async function whatsappWebhookRoutes(fastify: FastifyInstance): Promise<void> {
  // GET /webhook/whatsapp — Meta webhook verification
  fastify.get('/whatsapp', async (request, reply) => {
    const query = request.query as Record<string, string>;
    const mode = query['hub.mode'];
    const token = query['hub.verify_token'];
    const challenge = query['hub.challenge'];

    if (mode !== 'subscribe') return reply.status(400).send('Bad request');

    // Find tenant by verify_token
    const { data } = await supabaseAdmin
      .from('whatsapp_configs')
      .select('id')
      .eq('verify_token', token)
      .single();

    if (!data) return reply.status(403).send('Forbidden');
    return reply.send(parseInt(challenge, 10));
  });

  // POST /webhook/whatsapp — incoming messages
  fastify.post('/whatsapp', {
    config: { rawBody: true },
  }, async (request, reply) => {
    // Verify HMAC signature
    if (env.WHATSAPP_APP_SECRET) {
      const sig = request.headers['x-hub-signature-256'] as string;
      const body = (request as any).rawBody ?? JSON.stringify(request.body);
      const expected = 'sha256=' + createHmac('sha256', env.WHATSAPP_APP_SECRET)
        .update(body)
        .digest('hex');

      if (sig !== expected) return reply.status(401).send('Invalid signature');
    }

    // Respond 200 immediately — Meta requires response within 20s
    reply.status(200).send('OK');

    // Process asynchronously
    processWebhook(request.body as WhatsAppWebhookBody).catch((err) => {
      console.error('WhatsApp webhook processing error:', err);
    });
  });
}

async function processWebhook(body: WhatsAppWebhookBody): Promise<void> {
  if (body.object !== 'whatsapp_business_account') return;

  for (const entry of body.entry) {
    for (const change of entry.changes) {
      const value = change.value;
      const message = value.messages?.[0];
      if (!message || message.type !== 'text' || !message.text) continue;

      const phoneNumberId = value.metadata.phone_number_id;
      const senderPhone = message.from;
      const text = message.text.body;
      const contactName = value.contacts?.[0]?.profile?.name;

      // Find tenant by phone_number_id
      const { data: waConfig } = await supabaseAdmin
        .from('whatsapp_configs')
        .select('tenant_id, access_token, phone_number_id')
        .eq('phone_number_id', phoneNumberId)
        .eq('is_active', true)
        .single();

      if (!waConfig) continue;

      const tenantId = (waConfig as any).tenant_id as string;
      const accessToken = (waConfig as any).access_token as string;

      // Mark message as read
      await markMessageRead({ phoneNumberId, accessToken, messageId: message.id })
        .catch(() => {});

      // Find or create WhatsApp conversation
      const { data: existing } = await supabaseAdmin
        .from('conversations')
        .select('id, status')
        .eq('tenant_id', tenantId)
        .eq('whatsapp_phone', senderPhone)
        .not('status', 'eq', 'closed')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let conversationId: string;

      if (existing) {
        conversationId = existing.id as string;
      } else {
        const { data: created } = await supabaseAdmin
          .from('conversations')
          .insert({
            tenant_id: tenantId,
            channel: 'whatsapp',
            whatsapp_phone: senderPhone,
            whatsapp_contact_name: contactName,
            status: 'active',
          })
          .select('id')
          .single();

        if (!created) continue;
        conversationId = created.id as string;
      }

      // Save user message
      await supabaseAdmin.from('messages').insert({
        conversation_id: conversationId,
        tenant_id: tenantId,
        role: 'user',
        content: text,
      });

      // If escalated, messages go to agent only
      if (existing && (existing as any).status === 'escalated') continue;

      // RAG + generate response
      const history = await getConversationHistory(conversationId);
      const { chunks, topScore } = await retrieveRelevantChunks(tenantId, text);
      const systemPrompt = await buildSystemPrompt(tenantId, chunks);

      const { count: docCount } = await supabaseAdmin
        .from('documents')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('status', 'ready');

      const { text: botText, inputTokens, outputTokens } = await generateResponse({
        system: systemPrompt,
        messages: [...history.slice(-10), { role: 'user', content: text }],
      });

      // Check escalation
      const { shouldEscalate, reason } = evaluateEscalation({
        userMessage: text,
        botResponse: botText,
        topRagScore: topScore,
        hasDocuments: (docCount ?? 0) > 0,
        messageCount: history.length,
      });

      // Save bot message
      await supabaseAdmin.from('messages').insert({
        conversation_id: conversationId,
        tenant_id: tenantId,
        role: 'assistant',
        content: botText,
        tokens_used: inputTokens + outputTokens,
      });

      // Send reply to WhatsApp
      await sendWhatsAppMessage({ phoneNumberId, accessToken, to: senderPhone, text: botText });

      if (shouldEscalate) {
        const ticketId = await createTicketFromConversation(
          tenantId,
          conversationId,
          reason!,
          [...history, { role: 'user', content: text }, { role: 'assistant', content: botText }]
        );

        const escalationMsg = getEscalationMessage(ticketId);
        await supabaseAdmin.from('messages').insert({
          conversation_id: conversationId,
          tenant_id: tenantId,
          role: 'assistant',
          content: escalationMsg,
        });
        await sendWhatsAppMessage({ phoneNumberId, accessToken, to: senderPhone, text: escalationMsg });
      }
    }
  }
}
