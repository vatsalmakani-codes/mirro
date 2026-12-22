import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { docToObjectsArray, getObjectsMap, writeObjectToYMap } from '@mirro/shared';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';
import { roomManager } from '../yjs/roomManager.js';

describe('CRDT Merge, Undo Isolation, History Restore & 2,000-Object Perf', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
  });

  it('merges offline concurrent edits across two Y.Docs without data loss', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    const mapA = getObjectsMap(docA);
    const mapB = getObjectsMap(docB);

    // Offline edits on A
    docA.transact(() => {
      const y1 = new Y.Map<unknown>();
      writeObjectToYMap(y1, { type: 'sticky', x: 10, y: 20, w: 180, h: 140, text: 'From A' });
      mapA.set('obj-a', y1);
    }, 'local');

    // Offline edits on B
    docB.transact(() => {
      const y2 = new Y.Map<unknown>();
      writeObjectToYMap(y2, { type: 'rect', x: 300, y: 400, w: 160, h: 100, text: 'From B' });
      mapB.set('obj-b', y2);
    }, 'local');

    // Reconnect & exchange state vectors
    const svA = Y.encodeStateVector(docA);
    const svB = Y.encodeStateVector(docB);
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB, svA), 'remote');
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA, svB), 'remote');

    const objsA = docToObjectsArray(docA);
    const objsB = docToObjectsArray(docB);

    expect(objsA).toHaveLength(2);
    expect(objsB).toHaveLength(2);
    expect(objsA.map((o) => o.id).sort()).toEqual(['obj-a', 'obj-b']);
    expect(objsB.map((o) => o.id).sort()).toEqual(['obj-a', 'obj-b']);
  });

  it('keeps per-user UndoManager isolated while allowing everyone to undo AI edits', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    const mapA = getObjectsMap(docA);
    const mapB = getObjectsMap(docB);

    const undoA = new Y.UndoManager(mapA, {
      trackedOrigins: new Set<unknown>([null, 'local', 'ai']),
    });
    const undoB = new Y.UndoManager(mapB, {
      trackedOrigins: new Set<unknown>([null, 'local', 'ai']),
    });

    // User A creates obj-a
    docA.transact(() => {
      const y = new Y.Map<unknown>();
      writeObjectToYMap(y, { type: 'sticky', x: 0, y: 0, w: 100, h: 100, text: 'User A' });
      mapA.set('obj-a', y);
    }, 'local');

    // Sync A -> B as remote
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), 'ws-remote');

    // User B undoing should NOT remove User A's object
    undoB.undo();
    expect(mapB.has('obj-a')).toBe(true);

    // AI edit arrives with origin 'ai'
    const aiDoc = new Y.Doc();
    aiDoc.transact(() => {
      const y = new Y.Map<unknown>();
      writeObjectToYMap(y, { type: 'rect', x: 50, y: 50, w: 120, h: 80, text: 'AI Box' });
      getObjectsMap(aiDoc).set('ai-1', y);
    }, 'ai');
    const aiUpdate = Y.encodeStateAsUpdate(aiDoc);

    Y.applyUpdate(docA, aiUpdate, 'ai');
    Y.applyUpdate(docB, aiUpdate, 'ai');
    expect(mapA.has('ai-1')).toBe(true);
    expect(mapB.has('ai-1')).toBe(true);

    // User B CAN undo the AI edit
    undoB.undo();
    expect(mapB.has('ai-1')).toBe(false);
    expect(mapB.has('obj-a')).toBe(true);
  });

  it('compacts snapshots and restores version history cleanly', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { board_id, owner_token } = evalRes.json<{
      board_id: string;
      owner_token: string;
    }>();

    // Create initial object and take checkpoint v1
    await app.inject({
      method: 'POST',
      url: `/api/boards/${board_id}/objects`,
      headers: { authorization: `Bearer ${owner_token}` },
      payload: { type: 'sticky', x: 10, y: 10, text: 'Checkpoint v1' },
    });

    const cpRes = await app.inject({
      method: 'POST',
      url: `/api/boards/${board_id}/history`,
      headers: { authorization: `Bearer ${owner_token}` },
      payload: { label: 'Initial state' },
    });
    expect(cpRes.statusCode).toBe(201);

    // Add another object after checkpoint
    await app.inject({
      method: 'POST',
      url: `/api/boards/${board_id}/objects`,
      headers: { authorization: `Bearer ${owner_token}` },
      payload: { type: 'rect', x: 200, y: 200, text: 'After checkpoint' },
    });

    const histRes = await app.inject({
      method: 'GET',
      url: `/api/boards/${board_id}/history`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    const { versions } = histRes.json<{ versions: Array<{ id: string; label: string }> }>();
    const v1 = versions.find((v) => v.label === 'Initial state')!;
    expect(v1).toBeDefined();

    // Restore to v1
    const restoreRes = await app.inject({
      method: 'POST',
      url: `/api/boards/${board_id}/history/${v1.id}/restore`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    expect(restoreRes.statusCode).toBe(200);
    expect(restoreRes.json<{ objectCount: number }>().objectCount).toBe(1);

    const objsRes = await app.inject({
      method: 'GET',
      url: `/api/boards/${board_id}/objects`,
      headers: { authorization: `Bearer ${owner_token}` },
    });
    expect(objsRes.json<{ objects: unknown[] }>().objects).toHaveLength(1);
  });

  it('loads a 2,000-object board from Postgres snapshot in under 2 seconds', async () => {
    const evalRes = await app.inject({ method: 'POST', url: '/api/eval/session' });
    const { board_id } = evalRes.json<{ board_id: string }>();

    const room = await roomManager.getOrCreateRoom(board_id);
    const objectsMap = getObjectsMap(room.doc);
    room.doc.transact(() => {
      for (let i = 0; i < 2000; i++) {
        const yObj = new Y.Map<unknown>();
        writeObjectToYMap(yObj, {
          type: i % 2 === 0 ? 'sticky' : 'rect',
          x: (i % 50) * 220,
          y: Math.floor(i / 50) * 180,
          w: 180,
          h: 140,
          text: `Item #${i}`,
          zIndex: i,
        });
        objectsMap.set(`perf-${i}`, yObj);
      }
    }, 'perf-seed');

    await room.compactSnapshot('2000 objects');

    // Measure fresh cold load from Postgres into a new Y.Doc
    const t0 = performance.now();
    const freshRoom = await roomManager.getOrCreateRoom(board_id);
    await freshRoom.loadFromDb();
    const elapsedMs = performance.now() - t0;

    expect(docToObjectsArray(freshRoom.doc)).toHaveLength(2000);
    expect(elapsedMs).toBeLessThan(2000);
  });
});
