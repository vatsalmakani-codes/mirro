import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../db/index.js';
import { authenticate } from '../auth/middleware.js';
import { uuidSchema } from '../validation/schemas.js';

const createTodoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  notes: z.string().trim().max(2000).optional().default(''),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
});

const patchTodoSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(2000).optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  completed: z.boolean().optional(),
  reminded: z.boolean().optional(),
});

export async function todoRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/todos', { preHandler: [authenticate] }, async (request) => {
    const res = await pool.query(
      `SELECT id, title, notes, due_at, priority, completed, reminded, created_at, updated_at
       FROM user_todos
       WHERE user_id = $1
       ORDER BY completed ASC, due_at ASC NULLS LAST, created_at DESC`,
      [request.user.id]
    );
    return { todos: res.rows };
  });

  app.post('/api/todos', { preHandler: [authenticate] }, async (request, reply) => {
    const parsed = createTodoSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Invalid task payload' });
    }
    const { title, notes, dueAt, priority } = parsed.data;
    const res = await pool.query(
      `INSERT INTO user_todos (user_id, title, notes, due_at, priority)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, notes, due_at, priority, completed, reminded, created_at, updated_at`,
      [request.user.id, title, notes, dueAt ?? null, priority]
    );
    return reply.code(201).send({ todo: res.rows[0] });
  });

  app.patch<{ Params: { id: string } }>(
    '/api/todos/:id',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const idParsed = uuidSchema.safeParse(request.params.id);
      if (!idParsed.success) return reply.code(400).send({ error: 'Invalid task id' });

      const parsed = patchTodoSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Invalid task update' });
      }

      const existing = await pool.query(
        `SELECT id, title, notes, due_at, priority, completed, reminded
         FROM user_todos WHERE id = $1 AND user_id = $2`,
        [idParsed.data, request.user.id]
      );
      if ((existing.rowCount ?? 0) === 0) {
        return reply.code(404).send({ error: 'Task not found' });
      }

      const current = existing.rows[0];
      const next = {
        title: parsed.data.title ?? current.title,
        notes: parsed.data.notes ?? current.notes,
        dueAt: parsed.data.dueAt !== undefined ? parsed.data.dueAt : current.due_at,
        priority: parsed.data.priority ?? current.priority,
        completed: parsed.data.completed ?? current.completed,
        reminded: parsed.data.reminded ?? current.reminded,
      };

      const res = await pool.query(
        `UPDATE user_todos
         SET title = $1, notes = $2, due_at = $3, priority = $4, completed = $5, reminded = $6, updated_at = NOW()
         WHERE id = $7 AND user_id = $8
         RETURNING id, title, notes, due_at, priority, completed, reminded, created_at, updated_at`,
        [
          next.title,
          next.notes,
          next.dueAt,
          next.priority,
          next.completed,
          next.reminded,
          idParsed.data,
          request.user.id,
        ]
      );
      return { todo: res.rows[0] };
    }
  );

  app.delete<{ Params: { id: string } }>(
    '/api/todos/:id',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const idParsed = uuidSchema.safeParse(request.params.id);
      if (!idParsed.success) return reply.code(400).send({ error: 'Invalid task id' });

      const res = await pool.query(
        `DELETE FROM user_todos WHERE id = $1 AND user_id = $2 RETURNING id`,
        [idParsed.data, request.user.id]
      );
      if ((res.rowCount ?? 0) === 0) {
        return reply.code(404).send({ error: 'Task not found' });
      }
      return { ok: true };
    }
  );
}
