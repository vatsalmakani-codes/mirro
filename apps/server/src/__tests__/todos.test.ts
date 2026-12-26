import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';

describe('Personal To-Do, Schedule & Notes API', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('creates, lists, updates, isolates by user, and deletes personal tasks', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { owner_token, editor_token } = evalRes.json<{ owner_token: string; editor_token: string }>();

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/todos',
      headers: { authorization: `Bearer ${owner_token}` },
      payload: {
        title: 'Review Tree Test metrics',
        notes: 'Check directness percentage before sprint demo',
        dueAt: new Date(Date.now() + 3600_000).toISOString(),
        priority: 'high',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const { todo } = createRes.json<{ todo: { id: string; title: string; priority: string } }>();
    expect(todo.title).toBe('Review Tree Test metrics');
    expect(todo.priority).toBe('high');

    // Another user cannot see or modify owner's private task
    const editorList = await app.inject({
      method: 'GET',
      url: '/api/todos',
      headers: { authorization: `Bearer ${editor_token}` },
    });
    expect(editorList.statusCode).toBe(200);
    expect(editorList.json<{ todos: unknown[] }>().todos.some((t: any) => t.id === todo.id)).toBe(false);

    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/todos/${todo.id}`,
      headers: { authorization: `Bearer ${owner_token}` },
      payload: { completed: true },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json<{ todo: { completed: boolean } }>().todo.completed).toBe(true);

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/todos/${todo.id}`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    expect(delRes.statusCode).toBe(200);
  });
});
