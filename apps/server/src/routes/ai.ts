import type { FastifyInstance } from 'fastify';
import * as Y from 'yjs';
import { Redis } from 'ioredis';
import type { BoardObject } from '@mirro/shared';
import {
  canComment,
  canEdit,
  canView,
  getObjectsMap,
  writeObjectToYMap,
} from '@mirro/shared';
import { pool } from '../db/index.js';
import { authenticate, getBoardRole } from '../auth/middleware.js';
import { roomManager } from '../yjs/roomManager.js';
import { uuidSchema } from '../validation/schemas.js';

const INTERNAL_AI_SECRET =
  process.env.INTERNAL_AI_SECRET ?? process.env.JWT_SECRET ?? 'dev_mirro_secret_change_in_prod';

let queueRedis: Redis | null = null;
function getQueueRedis(): Redis | null {
  if (queueRedis) return queueRedis;
  const url = process.env.REDIS_URL;
  if (!url) return null;
  queueRedis = new Redis(url, { maxRetriesPerRequest: 2 });
  return queueRedis;
}

export async function aiRoutes(app: FastifyInstance): Promise<void> {
  // Enqueue an async AI Facilitator job
  app.post<{
    Params: { boardId: string };
    Body: {
      type: 'cluster' | 'diagram' | 'summary' | 'critique';
      selectedIds?: string[];
      prompt?: string;
    };
  }>(
    '/api/boards/:boardId/ai/jobs',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedBoard = uuidSchema.safeParse(request.params.boardId);
      if (!parsedBoard.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedBoard.data;
      const role = await getBoardRole(boardId, request.user.id);

      const jobType = request.body?.type;
      if (!['cluster', 'diagram', 'summary', 'critique'].includes(jobType)) {
        return reply.code(400).send({ error: 'Invalid AI job type' });
      }

      if (jobType === 'critique') {
        if (!canComment(role)) {
          return reply.code(403).send({ error: 'Forbidden: commenter role required' });
        }
      } else if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden: editor role required' });
      }

      const payload = {
        selectedIds: request.body.selectedIds ?? [],
        prompt: request.body.prompt ?? '',
      };

      // Prevent duplicate concurrent AI jobs of the same type on the same board
      const existing = await pool.query<{ id: string; status: string; progress: number }>(
        `SELECT id, status, progress FROM ai_jobs
         WHERE board_id = $1 AND type = $2 AND status IN ('queued', 'running')
         ORDER BY created_at DESC LIMIT 1`,
        [boardId, jobType]
      );
      if (existing.rows.length > 0) {
        return reply.code(202).send({
          jobId: existing.rows[0].id,
          status: existing.rows[0].status,
          progress: existing.rows[0].progress,
          deduped: true,
        });
      }

      const res = await pool.query<{ id: string }>(
        `INSERT INTO ai_jobs (board_id, user_id, type, status, progress, payload)
         VALUES ($1, $2, $3, 'queued', 0, $4)
         RETURNING id`,
        [boardId, request.user.id, jobType, JSON.stringify(payload)]
      );
      const jobId = res.rows[0].id;

      const token =
        request.headers.authorization?.replace(/^Bearer\s+/i, '') ??
        app.jwt.sign(request.user);

      const redis = getQueueRedis();
      if (redis) {
        await redis.rpush('mirro:ai:queue', JSON.stringify({ jobId, token }));
      }

      return reply.code(202).send({ jobId, status: 'queued', progress: 0 });
    }
  );

  // Cancel an in-flight AI job
  app.post<{ Params: { boardId: string; jobId: string } }>(
    '/api/boards/:boardId/ai/jobs/:jobId/cancel',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const bParsed = uuidSchema.safeParse(request.params.boardId);
      const jParsed = uuidSchema.safeParse(request.params.jobId);
      if (!bParsed.success || !jParsed.success) {
        return reply.code(400).send({ error: 'Invalid ID' });
      }
      const role = await getBoardRole(bParsed.data, request.user.id);
      if (!canComment(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }
      await pool.query(
        `UPDATE ai_jobs SET status = 'failed', error = 'Cancelled by user', updated_at = NOW()
         WHERE id = $1 AND board_id = $2 AND status IN ('queued', 'running')`,
        [jParsed.data, bParsed.data]
      );
      return { cancelled: true };
    }
  );

  // Poll AI job status & progress
  app.get<{ Params: { boardId: string; jobId: string } }>(
    '/api/boards/:boardId/ai/jobs/:jobId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const bParsed = uuidSchema.safeParse(request.params.boardId);
      const jParsed = uuidSchema.safeParse(request.params.jobId);
      if (!bParsed.success || !jParsed.success) {
        return reply.code(400).send({ error: 'Invalid ID' });
      }

      const role = await getBoardRole(bParsed.data, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const res = await pool.query(
        `SELECT id, type, status, progress, result, error, created_at, updated_at
         FROM ai_jobs
         WHERE id = $1 AND board_id = $2`,
        [jParsed.data, bParsed.data]
      );
      if (res.rows.length === 0) {
        return reply.code(404).send({ error: 'AI job not found' });
      }
      return { job: res.rows[0] };
    }
  );

  // Internal endpoint used by worker to apply AI edits into the live Y.Doc with origin 'ai'
  app.post<{
    Body: {
      boardId: string;
      upserts: Array<Partial<BoardObject> & { id: string }>;
    };
  }>('/internal/ai/apply', async (request, reply) => {
    const secret = request.headers['x-internal-secret'];
    if (secret !== INTERNAL_AI_SECRET) {
      return reply.code(401).send({ error: 'Unauthorized internal call' });
    }

    const { boardId, upserts } = request.body ?? {};
    if (!boardId || !Array.isArray(upserts)) {
      return reply.code(400).send({ error: 'boardId and upserts are required' });
    }

    const room = await roomManager.getOrCreateRoom(boardId);
    const objectsMap = getObjectsMap(room.doc);

    room.doc.transact(() => {
      for (const item of upserts) {
        let yObj = objectsMap.get(item.id);
        if (!yObj || !(yObj instanceof Y.Map)) {
          yObj = new Y.Map<unknown>();
          objectsMap.set(item.id, yObj);
        }
        writeObjectToYMap(yObj, { ...item, updatedAt: Date.now() });
      }
    }, 'ai');

    return { applied: upserts.length };
  });
}
