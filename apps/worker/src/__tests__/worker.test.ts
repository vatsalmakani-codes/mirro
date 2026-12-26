import { describe, expect, it } from 'vitest';
import type { BoardObject } from '@mirro/shared';
import {
  runBoardSummary,
  runClusterStickies,
  runCritiqueDesign,
  runTextToDiagram,
} from '../gemini.js';

describe('AI Worker Facilitator Functions', () => {
  const sampleStickies: BoardObject[] = [
    { id: 's1', type: 'sticky', x: 0, y: 0, w: 180, h: 140, text: 'Scale Redis pub/sub for WS' },
    { id: 's2', type: 'sticky', x: 200, y: 0, w: 180, h: 140, text: 'Improve UI onboarding UX' },
    { id: 's3', type: 'sticky', x: 400, y: 0, w: 180, h: 140, text: 'Deploy Postgres backup cron' },
  ];

  it('clusters sticky notes into labelled themes', async () => {
    const res = await runClusterStickies(sampleStickies);
    expect(res.clusters.length).toBeGreaterThanOrEqual(2);
    const totalItems = res.clusters.reduce((acc, c) => acc + c.itemIds.length, 0);
    expect(totalItems).toBe(3);
  });

  it('generates editable diagram nodes and connectors from text', async () => {
    const res = await runTextToDiagram('draw the architecture of a URL shortener');
    expect(res.nodes.length).toBeGreaterThanOrEqual(4);
    expect(res.edges.length).toBeGreaterThanOrEqual(4);
  });

  it('generates board summary with action items', async () => {
    const res = await runBoardSummary(sampleStickies);
    expect(res.summary.length).toBeGreaterThan(10);
    expect(res.actionItems.length).toBeGreaterThan(0);
  });

  it('generates system design critique comments referencing objects', async () => {
    const res = await runCritiqueDesign(sampleStickies);
    expect(res.critiques.length).toBeGreaterThanOrEqual(1);
    expect(res.critiques[0].comment.length).toBeGreaterThan(10);
  });
});
