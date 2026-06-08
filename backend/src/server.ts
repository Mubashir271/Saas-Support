import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env';
import { chatRoutes } from './routes/chat';
import { documentRoutes } from './routes/documents';
import { ticketRoutes } from './routes/tickets';
import { settingsRoutes } from './routes/settings';
import { whatsappWebhookRoutes } from './routes/webhook/whatsapp';

const fastify = Fastify({
  logger: env.NODE_ENV !== 'production' ? { level: 'info' } : false,
  // Enable raw body for HMAC signature verification
  bodyLimit: 10 * 1024 * 1024,
});

async function main(): Promise<void> {
  // CORS
  await fastify.register(cors, {
    origin: (origin, cb) => {
      // Allow widget CDN, dashboard, and same-origin
      const allowed = [
        env.WIDGET_CDN_ORIGIN,
        'http://localhost:3000', // Next.js dashboard dev
        'http://localhost:5173', // Widget dev
      ];
      if (!origin || allowed.some((o) => origin.startsWith(o))) {
        return cb(null, true);
      }
      cb(null, true); // In dev, allow all — tighten in prod
    },
    credentials: true,
  });

  // Multipart for file uploads
  await fastify.register(multipart);

  // Rate limiting
  await fastify.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
  });

  // Health check
  fastify.get('/health', async () => ({ status: 'ok', ts: Date.now() }));

  // API routes
  await fastify.register(chatRoutes, { prefix: '/api/v1/chat' });
  await fastify.register(documentRoutes, { prefix: '/api/v1/documents' });
  await fastify.register(ticketRoutes, { prefix: '/api/v1/tickets' });
  await fastify.register(settingsRoutes, { prefix: '/api/v1/settings' });

  // Webhook routes
  await fastify.register(whatsappWebhookRoutes, { prefix: '/webhook' });

  await fastify.listen({ port: env.PORT, host: '0.0.0.0' });
  console.log(`Backend running on http://0.0.0.0:${env.PORT}`);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
