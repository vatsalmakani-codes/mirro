import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { pool } from '../db/index.js';
import { authenticate } from '../auth/middleware.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post<{
    Body: { email: string; name: string; password: string };
  }>(
    '/api/auth/register',
    {
      config: {
        rateLimit: {
          max: process.env.NODE_ENV === 'test' ? 1000 : 20,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Invalid input' });
      }

      const { email, name, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();
      const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
      if (existing.rows.length > 0) {
        return reply.code(409).send({ error: 'Email already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const userRes = await client.query<{ id: string; email: string; name: string }>(
          `INSERT INTO users (email, name, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, email, name`,
          [normalizedEmail, name, passwordHash]
        );
        const user = userRes.rows[0];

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
    }
  );

  app.post<{
    Body: { email: string; password: string };
  }>(
    '/api/auth/login',
    {
      config: {
        rateLimit: {
          max: process.env.NODE_ENV === 'test' ? 1000 : 25,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.issues[0]?.message || 'Invalid input' });
      }

      const { email, password } = parsed.data;
      const res = await pool.query<{
        id: string;
        email: string;
        name: string;
        password_hash: string;
      }>(`SELECT id, email, name, password_hash FROM users WHERE email = $1`, [
        email.toLowerCase(),
      ]);

      const user = res.rows[0];
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return reply.code(401).send({ error: 'Invalid credentials' });
      }

      const payload = { id: user.id, email: user.email, name: user.name };
      const token = app.jwt.sign(payload);
      return { user: payload, token };
    }
  );

  app.get('/api/auth/me', { preHandler: [authenticate] }, async (request) => {
    return { user: request.user };
  });
}
