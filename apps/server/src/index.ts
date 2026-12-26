import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import jwt from '@fastify/jwt';
import websocket from '@fastify/websocket';
import { canView } from '@mirro/shared';
import { runMigrations } from './db/index.js';
import { getBoardRole, type AuthUser } from './auth/middleware.js';
import { roomManager } from './yjs/roomManager.js';
import { authRoutes } from './routes/auth.js';
import { workspaceRoutes } from './routes/workspaces.js';
import { boardRoutes } from './routes/boards.js';
import { commentRoutes } from './routes/comments.js';
import { aiRoutes } from './routes/ai.js';
import { researchRoutes } from './routes/research.js';
import { evalRoutes } from './routes/eval.js';
import { todoRoutes } from './routes/todos.js';
import { uuidSchema } from './validation/schemas.js';

const PORT = Number(process.env.PORT ?? 4000);
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev_mirro_secret_change_in_prod';

export async function buildApp() {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    bodyLimit: 2 * 1024 * 1024, // 2MB max payload
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(rateLimit, {
    max: process.env.NODE_ENV === 'test' ? 10_000 : 300,
    timeWindow: '1 minute',
  });

  await app.register(cors, {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
    credentials: true,
  });

  await app.register(jwt, {
    secret: JWT_SECRET,
    sign: { expiresIn: '7d' },
  });

  await app.register(websocket);

  app.get('/health', async () => ({ ok: true, instanceId: roomManager.instanceId }));

  await app.register(authRoutes);
  await app.register(workspaceRoutes);
  await app.register(boardRoutes);
  await app.register(commentRoutes);
  await app.register(aiRoutes);
  await app.register(researchRoutes);
  await app.register(evalRoutes);
  await app.register(todoRoutes);

  // Yjs WebSocket sync endpoint
  app.get<{
    Params: { boardId: string };
    Querystring: { token?: string };
  }>('/ws/boards/:boardId', { websocket: true }, async (socket, request) => {
    // Buffer frames arriving while async auth/room loading completes
    const pendingMessages: Uint8Array[] = [];
    let readyRoom: Awaited<ReturnType<typeof roomManager.getOrCreateRoom>> | null = null;

    const toBytes = (raw: Buffer | ArrayBuffer | Buffer[]) =>
      raw instanceof Buffer
        ? new Uint8Array(raw)
        : Array.isArray(raw)
          ? new Uint8Array(Buffer.concat(raw))
          : new Uint8Array(raw);

    socket.on('message', (raw: Buffer | ArrayBuffer | Buffer[]) => {
      const data = toBytes(raw);
      if (readyRoom) {
        readyRoom.handleMessage(socket, data);
      } else {
        pendingMessages.push(data);
      }
    });

    const parsedId = uuidSchema.safeParse(request.params.boardId);
    if (!parsedId.success) {
      socket.close(4000, 'Invalid board ID');
      return;
    }
    const boardId = parsedId.data;

    const token =
      request.query.token ||
      request.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      socket.close(4001, 'Missing auth token');
      return;
    }

    let user: AuthUser;
    try {
      user = app.jwt.verify<AuthUser>(token);
    } catch {
      socket.close(4001, 'Invalid auth token');
      return;
    }

    const role = await getBoardRole(boardId, user.id);
    if (!canView(role) || !role) {
      socket.close(4003, 'Forbidden');
      return;
    }

    const room = await roomManager.getOrCreateRoom(boardId);
    if (socket.readyState !== 1) return;

    room.addClient(socket, user.id, user.name, role);
    readyRoom = room;

    for (const msg of pendingMessages) {
      room.handleMessage(socket, msg);
    }
    pendingMessages.length = 0;

    socket.on('close', () => {
      room.removeClient(socket);
    });

    socket.on('error', () => {
      room.removeClient(socket);
    });
  });

  return app;
}

async function start() {
  await runMigrations();
  await roomManager.initRedis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  const app = await buildApp();
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`Mirro server listening on http://0.0.0.0:${PORT}`);
}

if (process.env.NODE_ENV !== 'test') {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
