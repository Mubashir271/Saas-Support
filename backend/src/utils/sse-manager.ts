import type { FastifyReply } from 'fastify';

interface SSEClient {
  reply: FastifyReply;
  conversationId: string;
  lastActivity: number;
}

// In-memory SSE connection registry: conversationId → SSEClient
const connections = new Map<string, SSEClient>();

export function registerSSE(conversationId: string, reply: FastifyReply): void {
  connections.set(conversationId, {
    reply,
    conversationId,
    lastActivity: Date.now(),
  });
}

export function unregisterSSE(conversationId: string): void {
  connections.delete(conversationId);
}

export function pushSSEMessage(
  conversationId: string,
  data: Record<string, unknown>
): boolean {
  const client = connections.get(conversationId);
  if (!client) return false;

  try {
    client.reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    client.lastActivity = Date.now();
    return true;
  } catch {
    connections.delete(conversationId);
    return false;
  }
}

export function hasActiveSSE(conversationId: string): boolean {
  return connections.has(conversationId);
}

// Clean up stale connections every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, client] of connections) {
    if (now - client.lastActivity > 5 * 60 * 1000) {
      connections.delete(id);
    }
  }
}, 5 * 60 * 1000);
