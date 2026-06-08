import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../db/supabase';
import { pushSSEMessage } from '../utils/sse-manager';
import { sendWhatsAppMessage } from '../services/whatsapp.service';

const replySchema = z.object({
  message: z.string().min(1).max(4000),
});

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assigned_to: z.string().uuid().optional(),
  resolution_notes: z.string().optional(),
});

export async function ticketRoutes(fastify: FastifyInstance): Promise<void> {
  // GET /api/v1/tickets — list tickets for tenant
  fastify.get('/', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    if (!tenantId) return reply.status(401).send({ error: 'Missing x-tenant-id' });

    const { status, limit = '50' } = request.query as { status?: string; limit?: string };

    let query = supabaseAdmin
      .from('tickets')
      .select(`
        id, title, status, priority, escalation_reason, created_at, updated_at,
        conversation:conversations(id, channel, session_id, whatsapp_phone, whatsapp_contact_name),
        assigned_user:users(id, full_name, email)
      `)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit, 10));

    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data ?? []);
  });

  // GET /api/v1/tickets/:id — get ticket with full conversation
  fastify.get('/:id', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { id } = request.params as { id: string };

    const { data: ticket } = await supabaseAdmin
      .from('tickets')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (!ticket) return reply.status(404).send({ error: 'Ticket not found' });

    const { data: messages } = await supabaseAdmin
      .from('messages')
      .select('id, role, content, created_at, agent_id')
      .eq('conversation_id', (ticket as any).conversation_id)
      .order('created_at', { ascending: true });

    return reply.send({ ...ticket, messages: messages ?? [] });
  });

  // POST /api/v1/tickets/:id/reply — agent sends a reply
  fastify.post('/:id/reply', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const agentId = (request.headers['x-agent-id'] as string) ?? '';
    const { id } = request.params as { id: string };

    const body = replySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { data: ticket } = await supabaseAdmin
      .from('tickets')
      .select('conversation_id, status')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (!ticket) return reply.status(404).send({ error: 'Ticket not found' });
    if ((ticket as any).status === 'closed') {
      return reply.status(400).send({ error: 'Ticket is closed' });
    }

    const conversationId = (ticket as any).conversation_id as string;

    // Get conversation channel
    const { data: conv } = await supabaseAdmin
      .from('conversations')
      .select('channel, whatsapp_phone, tenant_id')
      .eq('id', conversationId)
      .single();

    if (!conv) return reply.status(404).send({ error: 'Conversation not found' });

    // Save agent message
    await supabaseAdmin.from('messages').insert({
      conversation_id: conversationId,
      tenant_id: tenantId,
      role: 'agent',
      content: body.data.message,
      agent_id: agentId || undefined,
    });

    // Update ticket status to in_progress if still open
    if ((ticket as any).status === 'open') {
      await supabaseAdmin
        .from('tickets')
        .update({ status: 'in_progress' })
        .eq('id', id);
    }

    // Route reply to correct channel
    if ((conv as any).channel === 'widget') {
      pushSSEMessage(conversationId, {
        type: 'agent_message',
        content: body.data.message,
        timestamp: new Date().toISOString(),
      });
    } else if ((conv as any).channel === 'whatsapp') {
      const { data: waConfig } = await supabaseAdmin
        .from('whatsapp_configs')
        .select('phone_number_id, access_token')
        .eq('tenant_id', tenantId)
        .eq('is_active', true)
        .single();

      if (waConfig) {
        await sendWhatsAppMessage({
          phoneNumberId: (waConfig as any).phone_number_id,
          accessToken: (waConfig as any).access_token,
          to: (conv as any).whatsapp_phone,
          text: body.data.message,
        }).catch((err) => console.error('WhatsApp send failed:', err));
      }
    }

    return reply.send({ success: true });
  });

  // PATCH /api/v1/tickets/:id — update ticket status/assignment
  fastify.patch('/:id', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { id } = request.params as { id: string };

    const body = updateTicketSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const updates: Record<string, unknown> = { ...body.data };
    if (body.data.status === 'resolved' || body.data.status === 'closed') {
      updates.resolved_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from('tickets')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data);
  });
}
