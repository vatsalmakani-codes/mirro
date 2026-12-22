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
    await app.close();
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
});
