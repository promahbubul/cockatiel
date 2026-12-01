import { readFileSync } from 'node:fs';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { setupSocketIO } from './sockets/index.js';
import { authRoutes } from './routes/auth.routes.js';
import { userRoutes } from './routes/user.routes.js';
import { chatRoutes } from './routes/chat.routes.js';
import { messageRoutes } from './routes/message.routes.js';
import { callRoutes } from './routes/call.routes.js';
import { storyRoutes } from './routes/story.routes.js';

// Logo shown at the top of verification / reset emails (works from both src/ and dist/)
const EMAIL_LOGO = readFileSync(new URL('../assets/email-logo.png', import.meta.url));

const server = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  },
});

// Invalid MongoDB ObjectIds (and other cast errors) are client mistakes, not server failures.
server.setErrorHandler((error: any, request, reply) => {
  if (error?.name === 'CastError' || error?.name === 'BSONError' || /ObjectId/i.test(error?.message || '')) {
    return reply.status(400).send({ error: 'Invalid ID format' });
  }
  if (error?.statusCode && error.statusCode < 500) {
    return reply.status(error.statusCode).send({ error: error.message });
  }
  request.log.error(error);
  return reply.status(500).send({ error: 'Internal server error' });
});

async function main() {
  try {
    if (env.devMode) {
      console.warn('⚠️  DEV_MODE is enabled: verification and reset codes are printed to the console and auth rate limits are relaxed.');
    }

    await connectDatabase();

    await server.register(cors, {
      origin: true,
      credentials: true,
    });

    await server.register(jwt, {
      secret: env.jwtSecret,
      sign: { expiresIn: env.jwtExpiresIn },
    });

    // Routes opt in to rate limiting individually (see auth.routes.ts)
    await server.register(rateLimit, { global: false });

    await server.register(multipart, {
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB max file size
      },
    });

    server.get('/health', async () => ({
      status: 'ok',
      service: 'Cockatiel API Backend',
      timestamp: new Date().toISOString(),
    }));

    server.get('/email/logo.png', async (_request, reply) =>
      reply.header('Content-Type', 'image/png').header('Cache-Control', 'public, max-age=604800').send(EMAIL_LOGO)
    );

    await server.register(authRoutes, { prefix: '/api/auth' });
    await server.register(userRoutes, { prefix: '/api/users' });
    await server.register(chatRoutes, { prefix: '/api/chats' });
    await server.register(messageRoutes, { prefix: '/api/messages' });
    await server.register(callRoutes, { prefix: '/api/calls' });
    await server.register(storyRoutes, { prefix: '/api/stories' });

    const io = new SocketIOServer(server.server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
      transports: ['websocket', 'polling'],
    });

    setupSocketIO(io, server);

    const host = '0.0.0.0';
    await server.listen({ port: env.port, host });
    console.log(`🚀 Cockatiel Server running on http://${host}:${env.port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

main();
