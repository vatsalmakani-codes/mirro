import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { pool } from '../db/index.js';
import { authenticate } from '../auth/middleware.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post<{
    Body: { email: string; name: string; password: string };
  }>('/api/auth/register', async (request, reply) => {
    const { email, name, password } = request.body ?? {};
    if (!email || !name || !password) {
      return reply.code(400).send({ error: 'email, name, and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
    if (existing.rows.length > 0) {
      return reply.code(409).send({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const userRes = await client.query<{ id: string; email: string; name: string }>(
        `INSERT INTO users (email, name, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, email, name`,
        [normalizedEmail, name.trim(), passwordHash]
      );
      const user = userRes.rows[0];

      // Create default personal workspace
      const wsRes = await client.query<{ id: string }>(
        `INSERT INTO workspaces (name, owner_id) VALUES ($1, $2) RETURNING id`,
        [`${user.name}'s Workspace`, user.id]
      );
      await client.query(
        `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
        [wsRes.rows[0].id, user.id]
      );
      await client.query('COMMIT');

      const token = app.jwt.sign({ id: user.id, email: user.email, name: user.name });
      return reply.code(201).send({ user, token });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  });

  app.post<{
    Body: { email: string; password: string };
  }>('/api/auth/login', async (request, reply) => {
    const { email, password } = request.body ?? {};
    if (!email || !password) {
      return reply.code(400).send({ error: 'email and password are required' });
    }

    const res = await pool.query<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
    }>(`SELECT id, email, name, password_hash FROM users WHERE email = $1`, [
      email.trim().toLowerCase(),
    ]);

    const user = res.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const payload = { id: user.id, email: user.email, name: user.name };
    const token = app.jwt.sign(payload);
    return { user: payload, token };
  });

  app.get('/api/auth/me', { preHandler: [authenticate] }, async (request) => {
    return { user: request.user };
  });
}
