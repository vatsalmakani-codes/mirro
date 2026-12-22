import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';

describe('Eval Hooks & Server-Side RBAC', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  it('creates eval session and enforces RBAC on board objects', async () => {
    const evalRes = await app.inject({
      method: 'POST',
      url: '/api/eval/session',
    });
    expect(evalRes.statusCode).toBe(200);
    const session = evalRes.json<{
      board_id: string;
      owner_token: string;
      editor_token: string;
      commenter_token: string;
      viewer_token: string;
    }>();

    expect(session.board_id).toBeTruthy();
    expect(session.owner_token).toBeTruthy();
    expect(session.editor_token).toBeTruthy();
    expect(session.commenter_token).toBeTruthy();
    expect(session.viewer_token).toBeTruthy();

    // Viewer cannot create objects
    const viewerPost = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/objects`,
      headers: { authorization: `Bearer ${session.viewer_token}` },
      payload: { type: 'sticky', x: 10, y: 20, w: 150, h: 120, text: 'Nope' },
    });
    expect(viewerPost.statusCode).toBe(403);

    // Commenter cannot create objects
    const commenterPost = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/objects`,
      headers: { authorization: `Bearer ${session.commenter_token}` },
      payload: { type: 'sticky', x: 10, y: 20, w: 150, h: 120, text: 'Nope' },
    });
    expect(commenterPost.statusCode).toBe(403);

    // Editor can create objects
    const editorPost = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/objects`,
      headers: { authorization: `Bearer ${session.editor_token}` },
      payload: { type: 'sticky', x: 100, y: 200, w: 180, h: 140, text: 'Hello CRDT' },
    });
    expect(editorPost.statusCode).toBe(201);
    const { id } = editorPost.json<{ id: string }>();
    expect(id).toBeTruthy();

    // Owner can patch object
    const ownerPatch = await app.inject({
      method: 'PATCH',
      url: `/api/boards/${session.board_id}/objects/${id}`,
      headers: { authorization: `Bearer ${session.owner_token}` },
      payload: { text: 'Updated by Owner', x: 250 },
    });
    expect(ownerPatch.statusCode).toBe(200);

    // Viewer can read objects
    const viewerGet = await app.inject({
      method: 'GET',
      url: `/api/boards/${session.board_id}/objects`,
      headers: { authorization: `Bearer ${session.viewer_token}` },
    });
    expect(viewerGet.statusCode).toBe(200);
    const { objects } = viewerGet.json<{ objects: Array<{ id: string; text: string; x: number }> }>();
    expect(objects).toHaveLength(1);
    expect(objects[0].id).toBe(id);
    expect(objects[0].text).toBe('Updated by Owner');
    expect(objects[0].x).toBe(250);
  });
});
