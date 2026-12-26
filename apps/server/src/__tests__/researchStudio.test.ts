import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';

describe('UX Research Studio (Card Sorting & Tree Testing)', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  it('creates card sorting study, collects participant responses, computes agreement, and exports CSV/JSON', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { owner_token } = evalRes.json<{ owner_token: string }>();

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/research/studies',
      headers: { authorization: `Bearer ${owner_token}` },
      payload: {
        type: 'card_sorting',
        mode: 'closed',
        title: 'FinTech IA Card Sort',
        instructions: 'Sort each card into a category.',
        config: {
          cards: [
            { id: 'c1', label: 'My Loans' },
            { id: 'c2', label: 'Payment History' },
          ],
          categories: ['Loans', 'Payments'],
        },
      },
    });
    expect(createRes.statusCode).toBe(201);
    const { study } = createRes.json<{ study: { id: string; share_token: string } }>();

    // Participant 1 & 2 submit without auth
    await app.inject({
      method: 'POST',
      url: `/api/research/participate/${study.share_token}/submit`,
      payload: {
        participantName: 'P1',
        answers: { placements: { c1: 'Loans', c2: 'Payments' } },
      },
    });
    await app.inject({
      method: 'POST',
      url: `/api/research/participate/${study.share_token}/submit`,
      payload: {
        participantName: 'P2',
        answers: { placements: { c1: 'Loans', c2: 'Loans' } },
      },
    });

    const analyticsRes = await app.inject({
      method: 'GET',
      url: `/api/research/studies/${study.id}/analytics`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    expect(analyticsRes.statusCode).toBe(200);
    const analytics = analyticsRes.json<{
      totalResponses: number;
      cardAgreement: Array<{ cardId: string; topCategory: string; agreementPct: number }>;
    }>();
    expect(analytics.totalResponses).toBe(2);
    const c1 = analytics.cardAgreement.find((c) => c.cardId === 'c1');
    expect(c1?.topCategory).toBe('Loans');
    expect(c1?.agreementPct).toBe(100);

    const csvRes = await app.inject({
      method: 'GET',
      url: `/api/research/studies/${study.id}/export?format=csv`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.body).toContain('P1');
  });

  it('hides correctNodeId from participants and computes transparent tree testing metrics', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { owner_token } = evalRes.json<{ owner_token: string }>();

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/research/studies',
      headers: { authorization: `Bearer ${owner_token}` },
      payload: {
        type: 'tree_testing',
        title: 'Loan Nav Tree Test',
        config: {
          tree: {
            id: 'root',
            label: 'Home',
            children: [
              { id: 'payments', label: 'Payments', children: [{ id: 'receipts', label: 'Receipts' }] },
              { id: 'profile', label: 'Profile', children: [{ id: 'security', label: 'Security' }] },
            ],
          },
          tasks: [{ id: 't1', prompt: 'Find receipts', correctNodeId: 'receipts' }],
        },
      },
    });
    expect(createRes.statusCode).toBe(201);
    const { study } = createRes.json<{ study: { id: string; share_token: string } }>();

    // Participant fetch must NOT leak correctNodeId
    const pubRes = await app.inject({
      method: 'GET',
      url: `/api/research/participate/${study.share_token}`,
    });
    expect(pubRes.statusCode).toBe(200);
    expect(pubRes.body).not.toContain('correctNodeId');

    // Submit 1 direct success + 1 failure
    await app.inject({
      method: 'POST',
      url: `/api/research/participate/${study.share_token}/submit`,
      payload: {
        participantName: 'P1',
        answers: {
          taskResults: [
            { taskId: 't1', pickedNodeId: 'receipts', path: ['root', 'payments', 'receipts'], backtracks: 0, elapsedMs: 2400 },
          ],
        },
      },
    });
    await app.inject({
      method: 'POST',
      url: `/api/research/participate/${study.share_token}/submit`,
      payload: {
        participantName: 'P2',
        answers: {
          taskResults: [
            { taskId: 't1', pickedNodeId: 'security', path: ['root', 'profile', 'security'], backtracks: 1, elapsedMs: 5100 },
          ],
        },
      },
    });

    const analyticsRes = await app.inject({
      method: 'GET',
      url: `/api/research/studies/${study.id}/analytics`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    const { taskMetrics } = analyticsRes.json<{
      taskMetrics: Array<{ successRate: number; failureRate: number; directSuccessRate: number }>;
    }>();
    expect(taskMetrics[0].successRate).toBe(50);
    expect(taskMetrics[0].failureRate).toBe(50);
    expect(taskMetrics[0].directSuccessRate).toBe(50);
  });
});
