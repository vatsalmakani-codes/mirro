import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { docToObjectsArray, getObjectsMap, writeObjectToYMap } from '@mirro/shared';
import { buildApp } from '../index.js';
import { runMigrations } from '../db/index.js';
import { MSG_SYNC } from '../yjs/roomManager.js';

function connectYjsClient(
  baseUrl: string,
  boardId: string,
  token: string
): Promise<{
  ws: WebSocket;
  doc: Y.Doc;
  close: () => void;
}> {
  return new Promise((resolve, reject) => {
    const doc = new Y.Doc();
    const ws = new WebSocket(`${baseUrl}/ws/boards/${boardId}?token=${encodeURIComponent(token)}`);
    ws.binaryType = 'arraybuffer';

    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === 'ws-remote') return;
      if (ws.readyState === WebSocket.OPEN) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.writeUpdate(encoder, update);
        ws.send(encoding.toUint8Array(encoder));
      }
    };
    doc.on('update', onDocUpdate);

    ws.on('open', () => {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeSyncStep1(encoder, doc);
      ws.send(encoding.toUint8Array(encoder));
      resolve({
        ws,
        doc,
        close: () => {
          doc.off('update', onDocUpdate);
          ws.close();
          doc.destroy();
        },
      });
    });

    ws.on('message', (raw: ArrayBuffer) => {
      const data = new Uint8Array(raw);
      const decoder = decoding.createDecoder(data);
      const msgType = decoding.readVarUint(decoder);
      if (msgType === MSG_SYNC) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.readSyncMessage(decoder, encoder, doc, 'ws-remote');
        if (encoding.length(encoder) > 1 && ws.readyState === WebSocket.OPEN) {
          ws.send(encoding.toUint8Array(encoder));
        }
      }
    });

    ws.on('error', reject);
  });
}

describe('Realtime 6-Client WebSocket Concurrency + REST Eval E2E', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let httpUrl: string;
  let wsUrl: string;

  beforeAll(async () => {
    process.env.ENABLE_EVAL_HOOKS = 'true';
    await runMigrations();
    app = await buildApp();
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    httpUrl = address;
    wsUrl = address.replace('http://', 'ws://');
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('syncs 6 concurrent WebSocket editors + 1 REST create with zero lost edits and blocks viewer mutations', async () => {
    const evalRes = await fetch(`${httpUrl}/api/eval/session`, { method: 'POST' });
    expect(evalRes.status).toBe(200);
    const session = (await evalRes.json()) as {
      board_id: string;
      owner_token: string;
      editor_token: string;
      viewer_token: string;
    };

    const editors = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        connectYjsClient(
          wsUrl,
          session.board_id,
          i === 0 ? session.owner_token : session.editor_token
        )
      )
    );
    const viewer = await connectYjsClient(wsUrl, session.board_id, session.viewer_token);

    // 6 editors create objects simultaneously
    editors.forEach((client, idx) => {
      client.doc.transact(() => {
        const yObj = new Y.Map<unknown>();
        writeObjectToYMap(yObj, {
          type: 'sticky',
          x: idx * 200,
          y: 100,
          w: 180,
          h: 140,
          text: `Concurrent Edit ${idx}`,
        });
        getObjectsMap(client.doc).set(`ws-obj-${idx}`, yObj);
      }, 'local');
    });

    // Viewer attempts an illegal mutation over WS (server must drop it)
    viewer.doc.transact(() => {
      const yObj = new Y.Map<unknown>();
      writeObjectToYMap(yObj, {
        type: 'sticky',
        x: 0,
        y: 0,
        w: 100,
        h: 100,
        text: 'Illegal Viewer Edit',
      });
      getObjectsMap(viewer.doc).set('illegal-viewer-obj', yObj);
    }, 'local');

    // Also create 1 object via REST eval hook
    const restPost = await fetch(`${httpUrl}/api/boards/${session.board_id}/objects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.editor_token}`,
      },
      body: JSON.stringify({
        type: 'rect',
        x: 50,
        y: 300,
        w: 200,
        h: 100,
        text: 'REST Eval Hook Object',
      }),
    });
    expect(restPost.status).toBe(201);

    // Wait briefly for WebSocket fanout
    await new Promise((r) => setTimeout(r, 350));

    // Verify REST GET has all 7 valid objects and NOT the illegal viewer edit
    const getRes = await fetch(`${httpUrl}/api/boards/${session.board_id}/objects`, {
      headers: { Authorization: `Bearer ${session.viewer_token}` },
    });
    const { objects } = (await getRes.json()) as {
      objects: Array<{ id: string; text: string }>;
    };
    expect(objects).toHaveLength(7);
    expect(objects.some((o) => o.id === 'illegal-viewer-obj')).toBe(false);
    expect(objects.some((o) => o.text === 'REST Eval Hook Object')).toBe(true);

    // Verify all 6 WebSocket editors converged to the exact same 7 objects
    for (const ed of editors) {
      const arr = docToObjectsArray(ed.doc);
      expect(arr).toHaveLength(7);
    }

    editors.forEach((c) => c.close());
    viewer.close();
  });

  it('handles 12 concurrent editors and offline disconnect/reconnect merge without lost edits', async () => {
    const evalRes = await fetch(`${httpUrl}/api/eval/session`, { method: 'POST' });
    const session = (await evalRes.json()) as {
      board_id: string;
      editor_token: string;
    };

    const clients = await Promise.all(
      Array.from({ length: 12 }, () =>
        connectYjsClient(wsUrl, session.board_id, session.editor_token)
      )
    );

    // All 12 editors write concurrently
    clients.forEach((c, idx) => {
      c.doc.transact(() => {
        const yObj = new Y.Map<unknown>();
        writeObjectToYMap(yObj, {
          type: 'sticky',
          x: idx * 120,
          y: 50,
          w: 160,
          h: 120,
          text: `Editor-${idx}`,
        });
        getObjectsMap(c.doc).set(`ed12-${idx}`, yObj);
      }, 'local');
    });

    await new Promise((r) => setTimeout(r, 400));

    // Simulate client 0 going offline, making an edit, while client 1 edits online
    clients[0].ws.close();
    await new Promise((r) => setTimeout(r, 100));

    clients[0].doc.transact(() => {
      const yObj = new Y.Map<unknown>();
      writeObjectToYMap(yObj, {
        type: 'sticky',
        x: 500,
        y: 500,
        w: 180,
        h: 140,
        text: 'Offline Edit',
      });
      getObjectsMap(clients[0].doc).set('offline-1', yObj);
    }, 'local');

    clients[1].doc.transact(() => {
      const yObj = new Y.Map<unknown>();
      writeObjectToYMap(yObj, {
        type: 'rect',
        x: 700,
        y: 500,
        w: 180,
        h: 120,
        text: 'Online Edit',
      });
      getObjectsMap(clients[1].doc).set('online-1', yObj);
    }, 'local');

    // Reconnect client 0 using its existing Y.Doc
    await new Promise<void>((resolve, reject) => {
      const ws2 = new WebSocket(
        `${wsUrl}/ws/boards/${session.board_id}?token=${encodeURIComponent(session.editor_token)}`
      );
      ws2.binaryType = 'arraybuffer';
      ws2.on('open', () => {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.writeSyncStep1(encoder, clients[0].doc);
        ws2.send(encoding.toUint8Array(encoder));
        // Also send full local state diff to server
        const upEncoder = encoding.createEncoder();
        encoding.writeVarUint(upEncoder, MSG_SYNC);
        syncProtocol.writeUpdate(upEncoder, Y.encodeStateAsUpdate(clients[0].doc));
        ws2.send(encoding.toUint8Array(upEncoder));
        resolve();
      });
      ws2.on('message', (raw: ArrayBuffer) => {
        const decoder = decoding.createDecoder(new Uint8Array(raw));
        if (decoding.readVarUint(decoder) === MSG_SYNC) {
          const enc = encoding.createEncoder();
          encoding.writeVarUint(enc, MSG_SYNC);
          syncProtocol.readSyncMessage(decoder, enc, clients[0].doc, 'ws-remote');
          if (encoding.length(enc) > 1 && ws2.readyState === WebSocket.OPEN) {
            ws2.send(encoding.toUint8Array(enc));
          }
        }
      });
      ws2.on('error', reject);
      clients[0].ws = ws2;
    });

    await new Promise((r) => setTimeout(r, 400));

    // All 14 objects (12 initial + 1 offline + 1 online) must exist on server and clients
    const objsRes = await fetch(`${httpUrl}/api/boards/${session.board_id}/objects`, {
      headers: { Authorization: `Bearer ${session.editor_token}` },
    });
    const { objects } = (await objsRes.json()) as { objects: Array<{ id: string }> };
    expect(objects).toHaveLength(14);
    expect(objects.some((o) => o.id === 'offline-1')).toBe(true);
    expect(objects.some((o) => o.id === 'online-1')).toBe(true);
    expect(docToObjectsArray(clients[0].doc)).toHaveLength(14);

    clients.forEach((c) => c.close());
  });

  it('scales realtime updates across 2 RoomManager instances via Redis Pub/Sub', async () => {
    const { RoomManager } = await import('../yjs/roomManager.js');
    const rmA = new RoomManager();
    const rmB = new RoomManager();
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
    await rmA.initRedis(redisUrl);
    await rmB.initRedis(redisUrl);

    const evalRes = await fetch(`${httpUrl}/api/eval/session`, { method: 'POST' });
    const { board_id } = (await evalRes.json()) as { board_id: string };

    const roomA = await rmA.getOrCreateRoom(board_id);
    const roomB = await rmB.getOrCreateRoom(board_id);

    roomA.doc.transact(() => {
      const yObj = new Y.Map<unknown>();
      writeObjectToYMap(yObj, {
        type: 'sticky',
        x: 42,
        y: 84,
        w: 160,
        h: 120,
        text: 'Cross-instance sync',
      });
      getObjectsMap(roomA.doc).set('redis-sync-1', yObj);
    }, 'local');

    await new Promise((r) => setTimeout(r, 250));

    const objsB = docToObjectsArray(roomB.doc);
    expect(objsB.some((o) => o.id === 'redis-sync-1' && o.text === 'Cross-instance sync')).toBe(true);
  });
});
