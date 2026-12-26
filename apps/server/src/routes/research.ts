import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../db/index.js';
import { authenticate } from '../auth/middleware.js';
import { uuidSchema } from '../validation/schemas.js';

const createStudySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  boardId: z.string().uuid().nullable().optional(),
  type: z.enum(['card_sorting', 'tree_testing']),
  mode: z.enum(['open', 'closed', 'hybrid', 'tree']).default('open'),
  title: z.string().trim().min(2).max(200),
  description: z.string().max(2000).default(''),
  instructions: z.string().max(2000).default(''),
  config: z.record(z.string(), z.unknown()).default({}),
});

interface StudyTreeNode {
  id: string;
  label: string;
  children?: StudyTreeNode[];
}

function buildTreeLabelMap(
  node: StudyTreeNode | undefined,
  map: Record<string, string> = {}
): Record<string, string> {
  if (!node) return map;
  map[node.id] = node.label;
  for (const child of node.children ?? []) {
    buildTreeLabelMap(child, map);
  }
  return map;
}

interface StudyRow {
  id: string;
  workspace_id: string;
  board_id: string | null;
  created_by: string;
  type: 'card_sorting' | 'tree_testing';
  mode: 'open' | 'closed' | 'hybrid' | 'tree';
  title: string;
  description: string;
  instructions: string;
  config: {
    cards?: Array<{ id: string; label: string }>;
    categories?: string[];
    tree?: StudyTreeNode;
    tasks?: Array<{ id: string; prompt: string; correctNodeId: string }>;
  };
  share_token: string;
  status: string;
  created_at: string;
}

export async function researchRoutes(app: FastifyInstance): Promise<void> {
  // List studies in user's workspaces
  app.get('/api/research/studies', { preHandler: [authenticate] }, async (request) => {
    const res = await pool.query(
      `SELECT s.*,
              (SELECT COUNT(*)::int FROM research_responses r WHERE r.study_id = s.id) AS response_count
       FROM research_studies s
       JOIN workspace_members wm ON wm.workspace_id = s.workspace_id
       WHERE wm.user_id = $1
       ORDER BY s.updated_at DESC`,
      [request.user.id]
    );
    return { studies: res.rows };
  });

  // Create a new UX Research study
  app.post('/api/research/studies', { preHandler: [authenticate] }, async (request, reply) => {
    const parsed = createStudySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Invalid study' });
    }
    const data = parsed.data;
    let workspaceId = data.workspaceId;
    if (!workspaceId) {
      const wsRes = await pool.query<{ workspace_id: string }>(
        `SELECT workspace_id FROM workspace_members WHERE user_id = $1 LIMIT 1`,
        [request.user.id]
      );
      workspaceId = wsRes.rows[0]?.workspace_id;
    }
    if (!workspaceId) return reply.code(400).send({ error: 'No workspace found' });

    const shareToken = crypto.randomBytes(12).toString('base64url');
    const res = await pool.query(
      `INSERT INTO research_studies
       (workspace_id, board_id, created_by, type, mode, title, description, instructions, config, share_token)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *, 0 AS response_count`,
      [
        workspaceId,
        data.boardId ?? null,
        request.user.id,
        data.type,
        data.type === 'tree_testing' ? 'tree' : data.mode,
        data.title,
        data.description,
        data.instructions,
        JSON.stringify(data.config),
        shareToken,
      ]
    );
    return reply.code(201).send({ study: res.rows[0] });
  });

  // Update study (improve IA tree, tasks, title, status)
  app.patch<{ Params: { studyId: string } }>(
    '/api/research/studies/:studyId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedId = uuidSchema.safeParse(request.params.studyId);
      if (!parsedId.success) return reply.code(400).send({ error: 'Invalid study ID' });
      const patchSchema = z.object({
        title: z.string().trim().min(2).max(200).optional(),
        description: z.string().max(2000).optional(),
        instructions: z.string().max(2000).optional(),
        status: z.enum(['draft', 'active', 'closed']).optional(),
        config: z.record(z.string(), z.unknown()).optional(),
      });
      const parsed = patchSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Invalid update' });
      }
      const existing = await pool.query<StudyRow>(
        `SELECT s.* FROM research_studies s
         JOIN workspace_members wm ON wm.workspace_id = s.workspace_id
         WHERE s.id = $1 AND wm.user_id = $2`,
        [parsedId.data, request.user.id]
      );
      const study = existing.rows[0];
      if (!study) return reply.code(404).send({ error: 'Study not found' });

      const d = parsed.data;
      const upd = await pool.query(
        `UPDATE research_studies
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             instructions = COALESCE($3, instructions),
             status = COALESCE($4, status),
             config = COALESCE($5::jsonb, config),
             updated_at = NOW()
         WHERE id = $6
         RETURNING *, (SELECT COUNT(*)::int FROM research_responses r WHERE r.study_id = $6) AS response_count`,
        [
          d.title ?? null,
          d.description ?? null,
          d.instructions ?? null,
          d.status ?? null,
          d.config ? JSON.stringify(d.config) : null,
          study.id,
        ]
      );
      return { study: upd.rows[0] };
    }
  );

  // Delete a study (creator/workspace member)
  app.delete<{ Params: { studyId: string } }>(
    '/api/research/studies/:studyId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsed = uuidSchema.safeParse(request.params.studyId);
      if (!parsed.success) return reply.code(400).send({ error: 'Invalid study ID' });
      const res = await pool.query(
        `DELETE FROM research_studies s
         USING workspace_members wm
         WHERE s.id = $1 AND wm.workspace_id = s.workspace_id AND wm.user_id = $2
         RETURNING s.id`,
        [parsed.data, request.user.id]
      );
      if (res.rows.length === 0) return reply.code(404).send({ error: 'Study not found' });
      return { deleted: true };
    }
  );

  // Analytics endpoint with transparent metric calculations
  app.get<{ Params: { studyId: string } }>(
    '/api/research/studies/:studyId/analytics',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsed = uuidSchema.safeParse(request.params.studyId);
      if (!parsed.success) return reply.code(400).send({ error: 'Invalid study ID' });

      const studyRes = await pool.query<StudyRow>(
        `SELECT s.* FROM research_studies s
         JOIN workspace_members wm ON wm.workspace_id = s.workspace_id
         WHERE s.id = $1 AND wm.user_id = $2`,
        [parsed.data, request.user.id]
      );
      const study = studyRes.rows[0];
      if (!study) return reply.code(404).send({ error: 'Study not found' });

      const respRes = await pool.query<{
        id: string;
        participant_name: string;
        answers: Record<string, unknown>;
        created_at: string;
      }>(
        `SELECT id, participant_name, answers, created_at
         FROM research_responses WHERE study_id = $1 ORDER BY created_at DESC`,
        [study.id]
      );
      const responses = respRes.rows;

      if (study.type === 'card_sorting') {
        const cards = study.config.cards ?? [];
        const cardDist: Record<string, Record<string, number>> = {};
        const categoryCounts: Record<string, number> = {};
        const pairCoOccurrence: Record<string, number> = {};

        for (const c of cards) cardDist[c.id] = {};

        for (const r of responses) {
          // answers.placements: { [cardId]: categoryName }
          const placements = (r.answers.placements ?? {}) as Record<string, string>;
          const byCategory: Record<string, string[]> = {};
          for (const [cardId, cat] of Object.entries(placements)) {
            if (!cat) continue;
            if (!cardDist[cardId]) cardDist[cardId] = {};
            cardDist[cardId][cat] = (cardDist[cardId][cat] ?? 0) + 1;
            categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
            if (!byCategory[cat]) byCategory[cat] = [];
            byCategory[cat].push(cardId);
          }
          // Pairwise similarity
          for (const group of Object.values(byCategory)) {
            for (let i = 0; i < group.length; i++) {
              for (let j = i + 1; j < group.length; j++) {
                const key = [group[i], group[j]].sort().join('::');
                pairCoOccurrence[key] = (pairCoOccurrence[key] ?? 0) + 1;
              }
            }
          }
        }

        const total = responses.length;
        const cardAgreement = cards.map((card) => {
          const dist = cardDist[card.id] ?? {};
          const entries = Object.entries(dist).sort((a, b) => b[1] - a[1]);
          const topCategory = entries[0]?.[0] ?? 'Unassigned';
          const topCount = entries[0]?.[1] ?? 0;
          const agreementPct = total > 0 ? Math.round((topCount / total) * 100) : 0;
          return {
            cardId: card.id,
            label: card.label,
            topCategory,
            agreementPct,
            distribution: dist,
          };
        });

        const similarityPairs = Object.entries(pairCoOccurrence)
          .map(([pair, count]) => {
            const [a, b] = pair.split('::');
            const labelA = cards.find((c) => c.id === a)?.label ?? a;
            const labelB = cards.find((c) => c.id === b)?.label ?? b;
            return {
              cardA: labelA,
              cardB: labelB,
              agreementPct: total > 0 ? Math.round((count / total) * 100) : 0,
            };
          })
          .sort((x, y) => y.agreementPct - x.agreementPct)
          .slice(0, 12);

        return {
          study,
          totalResponses: total,
          cardAgreement,
          categoryCounts,
          similarityPairs,
          methodology:
            'Agreement % = (Participants placing card in top category / Valid responses) × 100.',
        };
      }

      // Tree Testing Analytics
      const tasks = study.config.tasks ?? [];
      const labelMap = buildTreeLabelMap(study.config.tree);
      const taskMetrics = tasks.map((task) => {
        let validAttempts = 0;
        let successCount = 0;
        let directSuccessCount = 0;
        let totalTimeMs = 0;
        const firstClicks: Record<string, number> = {};
        const pathCounts: Record<string, number> = {};

        for (const r of responses) {
          const taskResults = (r.answers.taskResults ?? []) as Array<{
            taskId: string;
            pickedNodeId: string;
            firstClickNodeId?: string;
            path: string[];
            backtracks: number;
            elapsedMs: number;
          }>;
          const attempt = taskResults.find((t) => t.taskId === task.id);
          if (!attempt) continue;
          validAttempts += 1;
          totalTimeMs += attempt.elapsedMs || 0;
          const ok = attempt.pickedNodeId === task.correctNodeId;
          if (ok) {
            successCount += 1;
            if ((attempt.backtracks ?? 0) === 0) directSuccessCount += 1;
          }
          const first = attempt.firstClickNodeId ?? attempt.path?.[1] ?? attempt.pickedNodeId;
          if (first) firstClicks[first] = (firstClicks[first] ?? 0) + 1;
          const pathLabels = (attempt.path ?? []).map((id) => labelMap[id] ?? id);
          const pathStr = pathLabels.join(' → ');
          if (pathStr) pathCounts[pathStr] = (pathCounts[pathStr] ?? 0) + 1;
        }

        const successRate =
          validAttempts > 0 ? Math.round((successCount / validAttempts) * 100) : 0;
        const failureRate = validAttempts > 0 ? 100 - successRate : 0;
        const directSuccessRate =
          validAttempts > 0 ? Math.round((directSuccessCount / validAttempts) * 100) : 0;
        const indirectSuccessRate = Math.max(0, successRate - directSuccessRate);
        const avgTimeMs = validAttempts > 0 ? Math.round(totalTimeMs / validAttempts) : 0;

        return {
          taskId: task.id,
          prompt: task.prompt,
          expectedLabel: labelMap[task.correctNodeId] ?? task.correctNodeId,
          validAttempts,
          successRate,
          failureRate,
          directSuccessRate,
          indirectSuccessRate,
          avgTimeMs,
          firstClickDistribution: Object.entries(firstClicks)
            .sort((a, b) => b[1] - a[1])
            .map(([nodeId, count]) => ({
              nodeId,
              label: labelMap[nodeId] ?? nodeId,
              count,
              pct: validAttempts > 0 ? Math.round((count / validAttempts) * 100) : 0,
            })),
          commonPaths: Object.entries(pathCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([path, count]) => ({ path, count })),
        };
      });

      return {
        study,
        totalResponses: responses.length,
        taskMetrics,
        methodology:
          'Task Success % = (Successful completions / Valid attempts) × 100; Direct Success % = (Successes with 0 backtracks / Valid attempts) × 100.',
      };
    }
  );

  // Export responses as CSV or JSON
  app.get<{ Params: { studyId: string }; Querystring: { format?: string } }>(
    '/api/research/studies/:studyId/export',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsed = uuidSchema.safeParse(request.params.studyId);
      if (!parsed.success) return reply.code(400).send({ error: 'Invalid study ID' });

      const studyRes = await pool.query<StudyRow>(
        `SELECT s.* FROM research_studies s
         JOIN workspace_members wm ON wm.workspace_id = s.workspace_id
         WHERE s.id = $1 AND wm.user_id = $2`,
        [parsed.data, request.user.id]
      );
      const study = studyRes.rows[0];
      if (!study) return reply.code(404).send({ error: 'Study not found' });

      const respRes = await pool.query(
        `SELECT id, participant_name, answers, created_at
         FROM research_responses WHERE study_id = $1 ORDER BY created_at ASC`,
        [study.id]
      );

      if (request.query.format === 'csv') {
        const header = 'response_id,participant_name,created_at,answers_json';
        const rows = respRes.rows.map(
          (r) =>
            `"${r.id}","${String(r.participant_name).replace(/"/g, '""')}","${r.created_at}","${JSON.stringify(
              r.answers
            ).replace(/"/g, '""')}"`
        );
        reply.header('Content-Type', 'text/csv; charset=utf-8');
        reply.header('Content-Disposition', `attachment; filename="study-${study.id}.csv"`);
        return [header, ...rows].join('\n');
      }

      reply.header('Content-Type', 'application/json');
      reply.header('Content-Disposition', `attachment; filename="study-${study.id}.json"`);
      return { study: { id: study.id, title: study.title, type: study.type }, responses: respRes.rows };
    }
  );

  // Public Participant Endpoint (no auth required, hides correct answers)
  app.get<{ Params: { shareToken: string } }>(
    '/api/research/participate/:shareToken',
    async (request, reply) => {
      const res = await pool.query<StudyRow>(
        `SELECT id, type, mode, title, description, instructions, config, status
         FROM research_studies WHERE share_token = $1`,
        [request.params.shareToken]
      );
      const study = res.rows[0];
      if (!study) return reply.code(404).send({ error: 'Study not found' });
      if (study.status === 'closed') return reply.code(410).send({ error: 'Study is closed' });

      const safeTasks = (study.config.tasks ?? []).map((t) => ({
        id: t.id,
        prompt: t.prompt,
      }));

      return {
        study: {
          id: study.id,
          type: study.type,
          mode: study.mode,
          title: study.title,
          description: study.description,
          instructions: study.instructions,
          config: {
            cards: study.config.cards ?? [],
            categories: study.config.categories ?? [],
            tree: study.config.tree ?? null,
            tasks: safeTasks,
          },
        },
      };
    }
  );

  app.post<{
    Params: { shareToken: string };
    Body: { participantName?: string; answers: Record<string, unknown> };
  }>(
    '/api/research/participate/:shareToken/submit',
    async (request, reply) => {
      const studyRes = await pool.query<{ id: string; status: string }>(
        `SELECT id, status FROM research_studies WHERE share_token = $1`,
        [request.params.shareToken]
      );
      const study = studyRes.rows[0];
      if (!study) return reply.code(404).send({ error: 'Study not found' });
      if (study.status === 'closed') return reply.code(410).send({ error: 'Study is closed' });

      const participantName = request.body?.participantName?.trim() || 'Anonymous';
      const answers = request.body?.answers ?? {};

      const ins = await pool.query(
        `INSERT INTO research_responses (study_id, participant_name, answers)
         VALUES ($1, $2, $3) RETURNING id, created_at`,
        [study.id, participantName, JSON.stringify(answers)]
      );
      return reply.code(201).send({ submitted: true, responseId: ins.rows[0].id });
    }
  );
}
