import type { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface WidgetJwtPayload {
  tenant_id: string;
  session_id: string;
  conversation_id: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    widgetPayload?: WidgetJwtPayload;
  }
}

export async function requireWidgetAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const auth = request.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Missing authorization header' });
  }

  try {
    const token = auth.slice(7);
    const payload = jwt.verify(token, env.JWT_SECRET) as WidgetJwtPayload;
    request.widgetPayload = payload;
  } catch {
    return reply.status(401).send({ error: 'Invalid or expired token' });
  }
}

export function signWidgetToken(payload: WidgetJwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
}

export function signAgentToken(payload: { user_id: string; tenant_id: string }): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '24h' });
}
