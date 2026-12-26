import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { pool } from '../db/index.js';

export async function evalRoutes(app: FastifyInstance): Promise<void> {
  if (process.env.ENABLE_EVAL_HOOKS !== 'true') {
    return;
  }

  app.post('/api/eval/session', async (_request, reply) => {
    const runId = crypto.randomUUID().slice(0, 8);
    const roles = ['owner', 'editor', 'commenter', 'viewer'] as const;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const users: Record<(typeof roles)[number], { id: string; email: string; name: string }> =
        {} as Record<(typeof roles)[number], { id: string; email: string; name: string }>;

      for (const role of roles) {
        const email = `eval-${role}-${runId}@mirro.test`;
        const name = `Eval ${role.charAt(0).toUpperCase() + role.slice(1)}`;
        const res = await client.query<{ id: string; email: string; name: string }>(
          `INSERT INTO users (email, name, password_hash)
           VALUES ($1, $2, 'eval-no-password')
           RETURNING id, email, name`,
          [email, name]
        );
        users[role] = res.rows[0];
      }

      const wsRes = await client.query<{ id: string }>(
        `INSERT INTO workspaces (name, owner_id) VALUES ($1, $2) RETURNING id`,
        [`Eval Workspace ${runId}`, users.owner.id]
      );
      const workspaceId = wsRes.rows[0].id;

      await client.query(
        `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
        [workspaceId, users.owner.id]
      );

      const boardRes = await client.query<{ id: string }>(
        `INSERT INTO boards (workspace_id, title, created_by)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [workspaceId, `Eval Board ${runId}`, users.owner.id]
      );
      const boardId = boardRes.rows[0].id;

      for (const role of roles) {
        await client.query(
          `INSERT INTO board_permissions (board_id, user_id, role) VALUES ($1, $2, $3)`,
          [boardId, users[role].id, role]
        );
      }

      await client.query('COMMIT');

      return reply.code(200).send({
        board_id: boardId,
        owner_token: app.jwt.sign(users.owner),
        editor_token: app.jwt.sign(users.editor),
        commenter_token: app.jwt.sign(users.commenter),
        viewer_token: app.jwt.sign(users.viewer),
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  });
}
