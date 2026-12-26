import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();
import crypto from 'node:crypto';
import pg from 'pg';
import { Redis } from 'ioredis';
import type { BoardObject } from '@mirro/shared';
import {
  runBoardSummary,
  runClusterStickies,
  runCritiqueDesign,
  runTextToDiagram,
} from './gemini.js';

const { Pool } = pg;

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ?? 'postgres://mirro:mirro_dev_password@localhost:5432/mirro',
});

const SERVER_URL = process.env.SERVER_URL ?? 'http://localhost:4000';
const INTERNAL_AI_SECRET =
  process.env.INTERNAL_AI_SECRET ?? process.env.JWT_SECRET ?? 'dev_mirro_secret_change_in_prod';

interface AiJobRow {
  id: string;
  board_id: string;
  user_id: string;
  type: 'cluster' | 'diagram' | 'summary' | 'critique';
  payload: { selectedIds?: string[]; prompt?: string };
}

async function setProgress(jobId: string, status: string, progress: number, result?: unknown, error?: string) {
  await pool.query(
    `UPDATE ai_jobs
     SET status = $2, progress = $3, result = COALESCE($4::jsonb, result), error = $5, updated_at = NOW()
     WHERE id = $1`,
    [jobId, status, progress, result ? JSON.stringify(result) : null, error ?? null]
  );
}

async function fetchBoardObjects(boardId: string, token: string): Promise<BoardObject[]> {
  const res = await fetch(`${SERVER_URL}/api/boards/${boardId}/objects`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Failed to fetch board objects: ${res.status}`);
  const data = (await res.json()) as { objects: BoardObject[] };
  return data.objects;
}

async function applyCrdtUpdates(
  boardId: string,
  upserts: Array<Partial<BoardObject> & { id: string }>
): Promise<void> {
  const res = await fetch(`${SERVER_URL}/internal/ai/apply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-secret': INTERNAL_AI_SECRET,
    },
    body: JSON.stringify({ boardId, upserts }),
  });
  if (!res.ok) {
    throw new Error(`Failed to apply AI CRDT update: ${res.status}`);
  }
}

export async function processAiJob(jobId: string, authToken: string): Promise<void> {
  const jobRes = await pool.query<AiJobRow>(`SELECT * FROM ai_jobs WHERE id = $1`, [jobId]);
  const job = jobRes.rows[0];
  if (!job) return;

  try {
    await setProgress(jobId, 'running', 15);
    const objects = await fetchBoardObjects(job.board_id, authToken);
    await setProgress(jobId, 'running', 45);

    if (job.type === 'cluster') {
      const selectedSet = new Set(job.payload.selectedIds ?? []);
      const stickies = objects.filter(
        (o) => o.type === 'sticky' && (selectedSet.size === 0 || selectedSet.has(o.id))
      );
      if (stickies.length === 0) {
        await setProgress(jobId, 'completed', 100, { message: 'No sticky notes to cluster' });
        return;
      }

      const { clusters } = await runClusterStickies(stickies);
      await setProgress(jobId, 'running', 80);

      const upserts: Array<Partial<BoardObject> & { id: string }> = [];
      const stickyMap = new Map(stickies.map((s) => [s.id, s]));
      let startX = 80;
      const startY = 80;

      for (const cluster of clusters) {
        const cols = 2;
        const cardW = 190;
        const cardH = 140;
        const gap = 20;
        const rows = Math.max(1, Math.ceil(cluster.itemIds.length / cols));
        const frameW = cols * (cardW + gap) + 40;
        const frameH = rows * (cardH + gap) + 70;

        upserts.push({
          id: crypto.randomUUID(),
          type: 'frame',
          x: startX,
          y: startY,
          w: frameW,
          h: frameH,
          text: cluster.theme,
          color: cluster.color,
          zIndex: 0,
        });

        cluster.itemIds.forEach((itemId, idx) => {
          const orig = stickyMap.get(itemId);
          if (!orig) return;
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          upserts.push({
            id: orig.id,
            x: startX + 20 + col * (cardW + gap),
            y: startY + 50 + row * (cardH + gap),
          });
        });

        startX += frameW + 48;
      }

      await applyCrdtUpdates(job.board_id, upserts);
      await setProgress(jobId, 'completed', 100, { clustersCount: clusters.length });
    } else if (job.type === 'diagram') {
      const diagram = await runTextToDiagram(job.payload.prompt || 'Web app architecture');
      await setProgress(jobId, 'running', 80);

      const upserts: Array<Partial<BoardObject> & { id: string }> = [];
      const keyToId = new Map<string, string>();
      const baseX = 120;
      const baseY = 120;

      for (const node of diagram.nodes) {
        const id = crypto.randomUUID();
        keyToId.set(node.key, id);
        upserts.push({
          id,
          type: node.type,
          x: baseX + node.col * 250,
          y: baseY + node.row * 160,
          w: 180,
          h: 90,
          text: node.label,
          color: node.color,
          zIndex: 5,
        });
      }

      for (const edge of diagram.edges) {
        const fromId = keyToId.get(edge.fromKey);
        const toId = keyToId.get(edge.toKey);
        if (fromId && toId) {
          upserts.push({
            id: crypto.randomUUID(),
            type: 'connector',
            x: 0,
            y: 0,
            w: 0,
            h: 0,
            fromId,
            toId,
            text: '',
          });
        }
      }

      await applyCrdtUpdates(job.board_id, upserts);
      await setProgress(jobId, 'completed', 100, {
        nodeCount: diagram.nodes.length,
        edgeCount: diagram.edges.length,
      });
    } else if (job.type === 'summary') {
      const summary = await runBoardSummary(objects);
      await setProgress(jobId, 'running', 80);

      const summaryText = `AI Summary:\n${summary.summary}\n\nAction Items:\n${summary.actionItems
        .map((a) => `• ${a}`)
        .join('\n')}`;
      await applyCrdtUpdates(job.board_id, [
        {
          id: crypto.randomUUID(),
          type: 'sticky',
          x: 80,
          y: 80,
          w: 320,
          h: 240,
          text: summaryText,
          color: '#E9D5FF',
          zIndex: 50,
        },
      ]);

      await setProgress(jobId, 'completed', 100, summary);
    } else if (job.type === 'critique') {
      const { critiques } = await runCritiqueDesign(objects);
      await setProgress(jobId, 'running', 80);

      for (const c of critiques) {
        await pool.query(
          `INSERT INTO comments (board_id, object_id, author_id, body, mentions)
           VALUES ($1, $2, $3, $4, '[]'::jsonb)`,
          [job.board_id, c.objectId, job.user_id, `[AI Critique] ${c.comment}`]
        );
      }

      await setProgress(jobId, 'completed', 100, { critiques });
    }
  } catch (err) {
    console.error(`[Worker] Job ${jobId} failed:`, err);
    await setProgress(jobId, 'failed', 100, undefined, (err as Error).message);
  }
}

async function startWorker() {
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const redis = new Redis(redisUrl);
  console.log('[Worker] Listening on mirro:ai:queue...');

  while (true) {
    try {
      const item = await redis.blpop('mirro:ai:queue', 0);
      if (!item) continue;
      const { jobId, token } = JSON.parse(item[1]) as { jobId: string; token: string };
      await processAiJob(jobId, token);
    } catch (err) {
      console.error('[Worker] Loop error:', err);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

if (process.env.NODE_ENV !== 'test' && process.argv[1]?.endsWith('index.ts')) {
  void startWorker();
}
