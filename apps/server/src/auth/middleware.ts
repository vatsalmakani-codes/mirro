import type { FastifyReply, FastifyRequest } from 'fastify';
import type { BoardRole } from '@mirro/shared';
import { pool } from '../db/index.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthUser;
    user: AuthUser;
  }
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: 'Unauthorized' });
  }
}

export async function getBoardRole(
  boardId: string,
  userId: string
): Promise<BoardRole | null> {
  const res = await pool.query<{ role: BoardRole }>(
    `SELECT role FROM board_permissions WHERE board_id = $1 AND user_id = $2`,
    [boardId, userId]
  );
  if (res.rows.length > 0) {
    return res.rows[0].role;
  }
  // Fallback to workspace membership if any
  const wsRes = await pool.query<{ role: BoardRole }>(
    `SELECT wm.role
     FROM boards b
     JOIN workspace_members wm ON wm.workspace_id = b.workspace_id
     WHERE b.id = $1 AND wm.user_id = $2`,
    [boardId, userId]
  );
  return wsRes.rows[0]?.role ?? null;
}
