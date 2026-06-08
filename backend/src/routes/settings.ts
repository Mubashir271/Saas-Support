import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../db/supabase';

const botConfigSchema = z.object({
  system_prompt: z.string().min(10).optional(),
  escalation_phrases: z.array(z.string()).optional(),
  max_context_messages: z.number().int().min(1).max(20).optional(),
  language: z.string().optional(),
});

const widgetConfigSchema = z.object({
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  bot_name: z.string().min(1).max(50).optional(),
  welcome_message: z.string().min(1).max(200).optional(),
  placeholder_text: z.string().max(100).optional(),
  position: z.enum(['bottom-right', 'bottom-left']).optional(),
  allowed_domains: z.array(z.string()).optional(),
});

const whatsappConfigSchema = z.object({
  phone_number_id: z.string().min(1),
  whatsapp_business_account_id: z.string().min(1),
  access_token: z.string().min(1),
  verify_token: z.string().min(8),
  is_active: z.boolean().optional(),
});

export async function settingsRoutes(fastify: FastifyInstance): Promise<void> {
  // GET/PATCH bot config
  fastify.get('/bot', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { data } = await supabaseAdmin
      .from('bot_configs')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();
    return reply.send(data ?? {});
  });

  fastify.patch('/bot', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const body = botConfigSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { data, error } = await supabaseAdmin
      .from('bot_configs')
      .upsert({ tenant_id: tenantId, ...body.data })
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data);
  });

  // GET/PATCH widget config
  fastify.get('/widget', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { data } = await supabaseAdmin
      .from('widget_configs')
      .select('*')
      .eq('tenant_id', tenantId)
      .single();
    return reply.send(data ?? {});
  });

  fastify.patch('/widget', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const body = widgetConfigSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { data, error } = await supabaseAdmin
      .from('widget_configs')
      .upsert({ tenant_id: tenantId, ...body.data })
      .select()
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data);
  });

  // GET/POST/PATCH whatsapp config
  fastify.get('/whatsapp', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const { data } = await supabaseAdmin
      .from('whatsapp_configs')
      .select('id, phone_number_id, whatsapp_business_account_id, verify_token, is_active, created_at')
      .eq('tenant_id', tenantId)
      .single();
    return reply.send(data ?? {});
  });

  fastify.post('/whatsapp', async (request, reply) => {
    const tenantId = (request.headers['x-tenant-id'] as string) ?? '';
    const body = whatsappConfigSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const { data, error } = await supabaseAdmin
      .from('whatsapp_configs')
      .upsert({ tenant_id: tenantId, ...body.data })
      .select('id, phone_number_id, verify_token, is_active')
      .single();

    if (error) return reply.status(500).send({ error: error.message });
    return reply.send(data);
  });
}
