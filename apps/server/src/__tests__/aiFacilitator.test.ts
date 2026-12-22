import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';

describe('AI Facilitator Jobs & Internal CRDT Apply', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  it('enforces RBAC on AI jobs and applies AI edits via CRDT room', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const session = evalRes.json<{
      board_id: string;
      owner_token: string;
      editor_token: string;
      commenter_token: string;
      viewer_token: string;
    }>();

    // Viewer cannot start AI diagram job
    const viewerJob = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/ai/jobs`,
      headers: { authorization: `Bearer ${session.viewer_token}` },
      payload: { type: 'diagram', prompt: 'URL shortener' },
    });
    expect(viewerJob.statusCode).toBe(403);

    // Commenter can start AI critique job, but not diagram
    const commenterDiagram = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/ai/jobs`,
      headers: { authorization: `Bearer ${session.commenter_token}` },
      payload: { type: 'diagram', prompt: 'URL shortener' },
    });
    expect(commenterDiagram.statusCode).toBe(403);

    const commenterCritique = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/ai/jobs`,
      headers: { authorization: `Bearer ${session.commenter_token}` },
      payload: { type: 'critique' },
    });
    expect(commenterCritique.statusCode).toBe(202);

    // Editor can enqueue diagram job and poll it
    const editorJob = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/ai/jobs`,
      headers: { authorization: `Bearer ${session.editor_token}` },
      payload: { type: 'diagram', prompt: 'URL shortener' },
    });
    expect(editorJob.statusCode).toBe(202);
    const { jobId } = editorJob.json<{ jobId: string }>();

    const pollRes = await app.inject({
      method: 'GET',
      url: `/api/boards/${session.board_id}/ai/jobs/${jobId}`,
      headers: { authorization: `Bearer ${session.editor_token}` },
    });
    expect(pollRes.statusCode).toBe(200);
    expect(pollRes.json<{ job: { id: string; type: string } }>().job.type).toBe('diagram');

    // Internal CRDT apply requires secret
    const unauthApply = await app.inject({
      method: 'POST',
      url: '/internal/ai/apply',
      payload: { boardId: session.board_id, upserts: [] },
    });
    expect(unauthApply.statusCode).toBe(401);

    // Internal CRDT apply updates live board objects
    const secret =
      process.env.INTERNAL_AI_SECRET ?? process.env.JWT_SECRET ?? 'dev_mirro_secret_change_in_prod';
    const applyRes = await app.inject({
      method: 'POST',
      url: '/internal/ai/apply',
      headers: { 'x-internal-secret': secret },
      payload: {
        boardId: session.board_id,
        upserts: [
          {
            id: 'ai-node-1',
            type: 'rect',
            x: 100,
            y: 100,
            w: 180,
            h: 90,
            text: 'API Gateway',
          },
        ],
      },
    });
    expect(applyRes.statusCode).toBe(200);

    const objsRes = await app.inject({
      method: 'GET',
      url: `/api/boards/${session.board_id}/objects`,
      headers: { authorization: `Bearer ${session.viewer_token}` },
    });
    const { objects } = objsRes.json<{ objects: Array<{ id: string; text: string }> }>();
    expect(objects.some((o) => o.id === 'ai-node-1' && o.text === 'API Gateway')).toBe(true);
  });
});
