import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';

describe('Security, Validation, Comments & Notifications', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  it('rejects weak passwords, invalid emails, and unauthenticated requests', async () => {
    const weakPw = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'test@mirro.dev', name: 'Test User', password: '123' },
    });
    expect(weakPw.statusCode).toBe(400);

    const badEmail = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'not-an-email', name: 'Test User', password: 'Password123!' },
    });
    expect(badEmail.statusCode).toBe(400);

    const unauth = await app.inject({
      method: 'GET',
      url: '/api/workspaces',
    });
    expect(unauth.statusCode).toBe(401);
  });

  it('rejects invalid UUIDs cleanly with 400 instead of 500', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { owner_token } = evalRes.json<{ owner_token: string }>();

    const badBoard = await app.inject({
      method: 'POST',
      url: '/api/boards/not-a-uuid/objects',
      headers: { authorization: `Bearer ${owner_token}` },
      payload: { type: 'sticky', x: 0, y: 0, text: 'test' },
    });
    expect(badBoard.statusCode).toBe(400);
  });

  it('enforces commenter RBAC and delivers @mention notifications', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const session = evalRes.json<{
      board_id: string;
      owner_token: string;
      editor_token: string;
      commenter_token: string;
      viewer_token: string;
    }>();

    // Viewer cannot post comments
    const viewerComment = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/comments`,
      headers: { authorization: `Bearer ${session.viewer_token}` },
      payload: { body: 'I am only a viewer' },
    });
    expect(viewerComment.statusCode).toBe(403);

    // Commenter can post comment and @mention Editor
    const commenterPost = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/comments`,
      headers: { authorization: `Bearer ${session.commenter_token}` },
      payload: { body: 'Hey @EvalEditor please review this architecture!' },
    });
    expect(commenterPost.statusCode).toBe(201);
    const { comment } = commenterPost.json<{ comment: { id: string } }>();

    // Editor receives mention notification
    const notifRes = await app.inject({
      method: 'GET',
      url: '/api/notifications',
      headers: { authorization: `Bearer ${session.editor_token}` },
    });
    expect(notifRes.statusCode).toBe(200);
    const { notifications } = notifRes.json<{
      notifications: Array<{ id: string; board_id: string; read: boolean; message: string }>;
    }>();
    const match = notifications.find((n) => n.board_id === session.board_id);
    expect(match).toBeDefined();
    expect(match?.read).toBe(false);

    // Mark notification read
    const readRes = await app.inject({
      method: 'POST',
      url: `/api/notifications/${match!.id}/read`,
      headers: { authorization: `Bearer ${session.editor_token}` },
    });
    expect(readRes.statusCode).toBe(200);

    // Resolve comment thread
    const resolveRes = await app.inject({
      method: 'PATCH',
      url: `/api/boards/${session.board_id}/comments/${comment.id}/resolve`,
      headers: { authorization: `Bearer ${session.commenter_token}` },
      payload: { resolved: true },
    });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.json<{ comment: { resolved: boolean } }>().comment.resolved).toBe(true);
  });

  it('enforces share link permissions', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const session = evalRes.json<{
      board_id: string;
      owner_token: string;
      editor_token: string;
    }>();

    // Editor cannot create share links (owner-only)
    const editorShare = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/share-links`,
      headers: { authorization: `Bearer ${session.editor_token}` },
      payload: { role: 'viewer' },
    });
    expect(editorShare.statusCode).toBe(403);

    // Owner creates share link
    const ownerShare = await app.inject({
      method: 'POST',
      url: `/api/boards/${session.board_id}/share-links`,
      headers: { authorization: `Bearer ${session.owner_token}` },
      payload: { role: 'editor' },
    });
    expect(ownerShare.statusCode).toBe(201);
    const { shareLink } = ownerShare.json<{ shareLink: { token: string } }>();

    // Register a new user and join via share link
    const uniqueEmail = `joiner-${Date.now()}@mirro.dev`;
    const regRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: uniqueEmail, name: 'Joiner', password: 'StrongPassword1!' },
    });
    expect(regRes.statusCode).toBe(201);
    const { token: joinerToken } = regRes.json<{ token: string }>();

    const joinRes = await app.inject({
      method: 'POST',
      url: `/api/share/${shareLink.token}/join`,
      headers: { authorization: `Bearer ${joinerToken}` },
    });
    expect(joinRes.statusCode).toBe(200);
    expect(joinRes.json<{ role: string }>().role).toBe('editor');
  });

  it('persists profile edits and password changes in PostgreSQL', async () => {
    const uniqueEmail = `profile-${Date.now()}@mindora.dev`;
    const regRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: uniqueEmail, name: 'Initial Name', password: 'Password123!' },
    });
    expect(regRes.statusCode).toBe(201);
    const { token } = regRes.json<{ token: string }>();

    const patchRes = await app.inject({
      method: 'PATCH',
      url: '/api/auth/profile',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Updated Researcher',
        role_title: 'Lead UX Researcher',
        organization: 'Mindora Lab',
        bio: 'Information architecture and usability testing.',
      },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json<{ user: { role_title: string } }>().user.role_title).toBe(
      'Lead UX Researcher'
    );

    const meRes = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(meRes.json<{ user: { name: string; organization: string } }>().user.organization).toBe(
      'Mindora Lab'
    );

    const pwRes = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${token}` },
      payload: { currentPassword: 'Password123!', newPassword: 'NewPassword456!' },
    });
    expect(pwRes.statusCode).toBe(200);

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: uniqueEmail, password: 'NewPassword456!' },
    });
    expect(loginRes.statusCode).toBe(200);
  });
});
