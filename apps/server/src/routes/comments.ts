import type { FastifyInstance } from 'fastify';
import { canComment, canView } from '@mirro/shared';
import { pool } from '../db/index.js';
import { authenticate, getBoardRole } from '../auth/middleware.js';
import { createCommentSchema, uuidSchema } from '../validation/schemas.js';

export async function commentRoutes(app: FastifyInstance): Promise<void> {
  // List comments on a board (viewer+)
  app.get<{ Params: { boardId: string } }>(
    '/api/boards/:boardId/comments',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedId = uuidSchema.safeParse(request.params.boardId);
      if (!parsedId.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedId.data;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const res = await pool.query(
        `SELECT c.*, u.name AS author_name, u.email AS author_email
         FROM comments c
         JOIN users u ON u.id = c.author_id
         WHERE c.board_id = $1
         ORDER BY c.created_at ASC`,
        [boardId]
      );
      return { comments: res.rows };
    }
  );

  // Create comment or reply + parse @mentions -> notifications (commenter+)
  app.post<{
    Params: { boardId: string };
    Body: { objectId?: string | null; parentId?: string | null; body: string };
  }>(
    '/api/boards/:boardId/comments',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedId = uuidSchema.safeParse(request.params.boardId);
      if (!parsedId.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedId.data;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canComment(role)) {
        return reply.code(403).send({ error: 'Forbidden: commenter role required' });
      }

      const parsedBody = createCommentSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return reply.code(400).send({ error: parsedBody.error.issues[0]?.message || 'Invalid input' });
      }

      const { objectId, parentId, body } = parsedBody.data;

      // Extract @mentions (match @email or @name against board collaborators)
      const mentionTokens = Array.from(body.matchAll(/@([^\s@,;:!?]+)/g)).map((m) =>
        m[1].toLowerCase()
      );

      const membersRes = await pool.query<{ id: string; name: string; email: string }>(
        `SELECT u.id, u.name, u.email
         FROM board_permissions bp
         JOIN users u ON u.id = bp.user_id
         WHERE bp.board_id = $1`,
        [boardId]
      );

      const mentionedUsers = membersRes.rows.filter((m) => {
        if (m.id === request.user.id) return false;
        const firstName = m.name.split(' ')[0].toLowerCase();
        const fullNameSlug = m.name.replace(/\s+/g, '').toLowerCase();
        return mentionTokens.some(
          (t) => t === m.email.toLowerCase() || t === firstName || t === fullNameSlug
        );
      });

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const insertRes = await client.query(
          `INSERT INTO comments (board_id, object_id, parent_id, author_id, body, mentions)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING *`,
          [
            boardId,
            objectId ?? null,
            parentId ?? null,
            request.user.id,
            body,
            JSON.stringify(mentionedUsers.map((u) => ({ id: u.id, name: u.name }))),
          ]
        );
        const comment = insertRes.rows[0];

        for (const target of mentionedUsers) {
          await client.query(
            `INSERT INTO notifications (user_id, board_id, comment_id, type, message)
             VALUES ($1, $2, $3, 'mention', $4)`,
            [
              target.id,
              boardId,
              comment.id,
              `${request.user.name} mentioned you: "${body.slice(0, 80)}"`,
            ]
          );
        }

        await client.query('COMMIT');
        return reply.code(201).send({
          comment: {
            ...comment,
            author_name: request.user.name,
            author_email: request.user.email,
          },
        });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  );

  // Resolve / unresolve comment thread (commenter+)
  app.patch<{
    Params: { boardId: string; commentId: string };
    Body: { resolved: boolean };
  }>(
    '/api/boards/:boardId/comments/:commentId/resolve',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const boardParsed = uuidSchema.safeParse(request.params.boardId);
      const commentParsed = uuidSchema.safeParse(request.params.commentId);
      if (!boardParsed.success || !commentParsed.success) {
        return reply.code(400).send({ error: 'Invalid ID' });
      }

      const role = await getBoardRole(boardParsed.data, request.user.id);
      if (!canComment(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const resolved = Boolean(request.body?.resolved ?? true);
      const res = await pool.query(
        `UPDATE comments SET resolved = $1 WHERE id = $2 AND board_id = $3 RETURNING *`,
        [resolved, commentParsed.data, boardParsed.data]
      );
      if (res.rows.length === 0) {
        return reply.code(404).send({ error: 'Comment not found' });
      }
      return { comment: res.rows[0] };
    }
  );

  // Notifications for current user
  app.get('/api/notifications', { preHandler: [authenticate] }, async (request) => {
    const res = await pool.query(
      `SELECT n.*, b.title AS board_title
       FROM notifications n
       JOIN boards b ON b.id = n.board_id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 30`,
      [request.user.id]
    );
    return { notifications: res.rows };
  });

  app.post<{ Params: { notificationId: string } }>(
    '/api/notifications/:notificationId/read',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsed = uuidSchema.safeParse(request.params.notificationId);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid notification ID' });
      }
      await pool.query(
        `UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2`,
        [parsed.data, request.user.id]
      );
      return { ok: true };
    }
  );
}
