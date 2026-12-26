import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { BoardRole } from '@mirro/shared';
import { canAdmin, canView } from '@mirro/shared';
import { pool } from '../db/index.js';
import { authenticate, getBoardRole } from '../auth/middleware.js';

export async function workspaceRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/workspaces', { preHandler: [authenticate] }, async (request) => {
    const res = await pool.query(
      `SELECT w.id, w.name, w.owner_id, w.created_at, wm.role
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE wm.user_id = $1
       ORDER BY w.created_at ASC`,
      [request.user.id]
    );
    return { workspaces: res.rows };
  });

  app.post<{ Body: { name: string } }>(
    '/api/workspaces',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const name = request.body?.name?.trim();
      if (!name) return reply.code(400).send({ error: 'name is required' });

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const wsRes = await client.query(
          `INSERT INTO workspaces (name, owner_id) VALUES ($1, $2) RETURNING *`,
          [name, request.user.id]
        );
        await client.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
          [wsRes.rows[0].id, request.user.id]
        );
        await client.query('COMMIT');
        return reply.code(201).send({ workspace: wsRes.rows[0] });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );

  app.get<{ Params: { workspaceId: string } }>(
    '/api/workspaces/:workspaceId/boards',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { workspaceId } = request.params;
      const memberRes = await pool.query(
        `SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2`,
        [workspaceId, request.user.id]
      );
      if (memberRes.rows.length === 0) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const boardsRes = await pool.query(
        `SELECT b.*, COALESCE(bp.role, wm.role) AS role
         FROM boards b
         LEFT JOIN board_permissions bp ON bp.board_id = b.id AND bp.user_id = $2
         LEFT JOIN workspace_members wm ON wm.workspace_id = b.workspace_id AND wm.user_id = $2
         WHERE b.workspace_id = $1
         ORDER BY b.updated_at DESC`,
        [workspaceId, request.user.id]
      );
      return { boards: boardsRes.rows };
    }
  );

  app.post<{ Body: { workspaceId?: string; title: string } }>(
    '/api/boards',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const title = request.body?.title?.trim() || 'Untitled Board';
      let workspaceId = request.body?.workspaceId;

      if (!workspaceId) {
        const wsRes = await pool.query<{ workspace_id: string }>(
          `SELECT workspace_id FROM workspace_members WHERE user_id = $1 LIMIT 1`,
          [request.user.id]
        );
        workspaceId = wsRes.rows[0]?.workspace_id;
      }
      if (!workspaceId) {
        return reply.code(400).send({ error: 'No workspace found' });
      }

      const memberRes = await pool.query<{ role: BoardRole }>(
        `SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2`,
        [workspaceId, request.user.id]
      );
      if (memberRes.rows.length === 0 || !canView(memberRes.rows[0].role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const boardRes = await client.query(
          `INSERT INTO boards (workspace_id, title, created_by) VALUES ($1, $2, $3) RETURNING *`,
          [workspaceId, title, request.user.id]
        );
        await client.query(
          `INSERT INTO board_permissions (board_id, user_id, role) VALUES ($1, $2, 'owner')`,
          [boardRes.rows[0].id, request.user.id]
        );
        await client.query('COMMIT');
        return reply.code(201).send({ board: { ...boardRes.rows[0], role: 'owner' } });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );

  app.get<{ Params: { boardId: string } }>(
    '/api/boards/:boardId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const boardRes = await pool.query(`SELECT * FROM boards WHERE id = $1`, [boardId]);
      if (boardRes.rows.length === 0) {
        return reply.code(404).send({ error: 'Board not found' });
      }

      const membersRes = await pool.query(
        `SELECT u.id, u.name, u.email, bp.role
         FROM board_permissions bp
         JOIN users u ON u.id = bp.user_id
         WHERE bp.board_id = $1`,
        [boardId]
      );

      return {
        board: boardRes.rows[0],
        role,
        members: membersRes.rows,
      };
    }
  );

  app.post<{
    Params: { boardId: string };
    Body: { email: string; role: BoardRole };
  }>(
    '/api/boards/:boardId/members',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const callerRole = await getBoardRole(boardId, request.user.id);
      if (!canAdmin(callerRole)) {
        return reply.code(403).send({ error: 'Only board owners can manage members' });
      }

      const { email, role } = request.body ?? {};
      if (!email || !['owner', 'editor', 'commenter', 'viewer'].includes(role)) {
        return reply.code(400).send({ error: 'Valid email and role are required' });
      }

      const userRes = await pool.query<{ id: string; name: string; email: string }>(
        `SELECT id, name, email FROM users WHERE email = $1`,
        [email.trim().toLowerCase()]
      );
      if (userRes.rows.length === 0) {
        return reply.code(404).send({ error: 'User not found' });
      }

      const targetUser = userRes.rows[0];
      await pool.query(
        `INSERT INTO board_permissions (board_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (board_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
        [boardId, targetUser.id, role]
      );

      return { member: { ...targetUser, role } };
    }
  );

  app.post<{
    Params: { boardId: string };
    Body: { role: 'editor' | 'commenter' | 'viewer' };
  }>(
    '/api/boards/:boardId/share-links',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const callerRole = await getBoardRole(boardId, request.user.id);
      if (!canAdmin(callerRole)) {
        return reply.code(403).send({ error: 'Only board owners can create share links' });
      }

      const role = request.body?.role ?? 'viewer';
      if (!['editor', 'commenter', 'viewer'].includes(role)) {
        return reply.code(400).send({ error: 'Invalid share link role' });
      }

      const token = crypto.randomBytes(24).toString('base64url');
      const res = await pool.query(
        `INSERT INTO share_links (board_id, token, role, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING id, board_id, token, role, created_at`,
        [boardId, token, role, request.user.id]
      );

      return reply.code(201).send({ shareLink: res.rows[0] });
    }
  );

  app.post<{ Params: { token: string } }>(
    '/api/share/:token/join',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { token } = request.params;
      const linkRes = await pool.query<{
        board_id: string;
        role: BoardRole;
        expires_at: Date | null;
      }>(`SELECT board_id, role, expires_at FROM share_links WHERE token = $1`, [token]);

      const link = linkRes.rows[0];
      if (!link) {
        return reply.code(404).send({ error: 'Share link not found' });
      }
      if (link.expires_at && link.expires_at < new Date()) {
        return reply.code(410).send({ error: 'Share link expired' });
      }

      await pool.query(
        `INSERT INTO board_permissions (board_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (board_id, user_id) DO NOTHING`,
        [link.board_id, request.user.id, link.role]
      );

      const finalRole = await getBoardRole(link.board_id, request.user.id);
      return { boardId: link.board_id, role: finalRole };
    }
  );

  app.patch<{
    Params: { boardId: string };
    Body: { title?: string };
  }>(
    '/api/boards/:boardId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canAdmin(role)) {
        return reply.code(403).send({ error: 'Only board owners can update board settings' });
      }
      const title = request.body?.title?.trim();
      if (!title) return reply.code(400).send({ error: 'title is required' });

      const res = await pool.query(
        `UPDATE boards SET title = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
        [title, boardId]
      );
      if (res.rows.length === 0) return reply.code(404).send({ error: 'Board not found' });
      return { board: res.rows[0] };
    }
  );

  app.post<{ Params: { boardId: string } }>(
    '/api/boards/:boardId/duplicate',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const srcRes = await pool.query<{ workspace_id: string; title: string }>(
        `SELECT workspace_id, title FROM boards WHERE id = $1`,
        [boardId]
      );
      const src = srcRes.rows[0];
      if (!src) return reply.code(404).send({ error: 'Board not found' });

      const client = await pool.connect();
      let newBoardId = '';
      let newBoardRow: Record<string, unknown> = {};
      try {
        await client.query('BEGIN');
        const bRes = await client.query(
          `INSERT INTO boards (workspace_id, title, created_by) VALUES ($1, $2, $3) RETURNING *`,
          [src.workspace_id, `${src.title} (Copy)`, request.user.id]
        );
        newBoardRow = bRes.rows[0];
        newBoardId = String(newBoardRow.id);
        await client.query(
          `INSERT INTO board_permissions (board_id, user_id, role) VALUES ($1, $2, 'owner')`,
          [newBoardId, request.user.id]
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }

      // Copy CRDT objects into new room
      const { roomManager } = await import('../yjs/roomManager.js');
      const { docToObjectsArray, getObjectsMap, writeObjectToYMap } = await import('@mirro/shared');
      const Y = await import('yjs');
      const srcRoom = await roomManager.getOrCreateRoom(boardId);
      const dstRoom = await roomManager.getOrCreateRoom(newBoardId);
      const objects = docToObjectsArray(srcRoom.doc);
      const dstMap = getObjectsMap(dstRoom.doc);
      dstRoom.doc.transact(() => {
        for (const obj of objects) {
          const yObj = new Y.Map<unknown>();
          writeObjectToYMap(yObj, obj);
          dstMap.set(obj.id, yObj);
        }
      }, 'duplicate');
      await dstRoom.compactSnapshot('Duplicated board', request.user.id);

      return reply.code(201).send({ board: { ...newBoardRow, role: 'owner' } });
    }
  );

  app.delete<{ Params: { boardId: string } }>(
    '/api/boards/:boardId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canAdmin(role)) {
        return reply.code(403).send({ error: 'Only board owners can delete boards' });
      }
      await pool.query(`DELETE FROM boards WHERE id = $1`, [boardId]);
      return { deleted: true };
    }
  );
}
