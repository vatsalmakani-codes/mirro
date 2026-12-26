import { useEffect, useMemo, useRef, useState } from 'react';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { IndexeddbPersistence } from 'y-indexeddb';
import type { BoardObject } from '@mirro/shared';
import { docToObjectsArray, getObjectsMap, writeObjectToYMap } from '@mirro/shared';
import { WS_URL, getToken } from '../api';

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_AI_UPDATE = 10;

export interface RemoteCursor {
  clientId: number;
  userId: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

const CURSOR_COLORS = [
  '#ef4444',
  '#f97316',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
];

export function useBoardSync(
  boardId: string,
  user: { id: string; name: string } | null
) {
  const [objects, setObjects] = useState<BoardObject[]>([]);
  const [cursors, setCursors] = useState<RemoteCursor[]>([]);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [wakingServer, setWakingServer] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => {
    if (status !== 'connecting') {
      setWakingServer(false);
      return;
    }
    const id = window.setTimeout(() => setWakingServer(true), 2500);
    return () => window.clearTimeout(id);
  }, [status]);

  const doc = useMemo(() => new Y.Doc(), [boardId]);
  const awareness = useMemo(() => new awarenessProtocol.Awareness(doc), [doc]);
  const undoManager = useMemo(() => {
    const objectsMap = getObjectsMap(doc);
    return new Y.UndoManager(objectsMap, {
      trackedOrigins: new Set<unknown>([null, 'local', 'ai']),
    });
  }, [doc]);

  const wsRef = useRef<WebSocket | null>(null);
  const userColor = useMemo(() => {
    const hash = (user?.id ?? 'anon')
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return CURSOR_COLORS[hash % CURSOR_COLORS.length];
  }, [user?.id]);

  useEffect(() => {
    const objectsMap = getObjectsMap(doc);

    const updateObjects = () => {
      setObjects(docToObjectsArray(doc));
    };

    const updateUndoState = () => {
      setCanUndo(undoManager.undoStack.length > 0);
      setCanRedo(undoManager.redoStack.length > 0);
    };

    objectsMap.observeDeep(updateObjects);
    undoManager.on('stack-item-added', updateUndoState);
    undoManager.on('stack-item-popped', updateUndoState);
    updateObjects();

    // Offline IndexedDB persistence
    const idb = new IndexeddbPersistence(`mirro-board-${boardId}`, doc);

    let disposed = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const token = getToken();
      if (!token) {
        setStatus('offline');
        return;
      }

      setStatus('connecting');
      const ws = new WebSocket(`${WS_URL}/ws/boards/${boardId}?token=${encodeURIComponent(token)}`);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setStatus('connected');

        // Send SyncStep1
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.writeSyncStep1(encoder, doc);
        ws.send(encoding.toUint8Array(encoder));

        // Announce local user awareness
        if (user) {
          awareness.setLocalStateField('user', {
            userId: user.id,
            name: user.name,
            color: userColor,
          });
        }
      };

      ws.onmessage = (event) => {
        const data = new Uint8Array(event.data as ArrayBuffer);
        const decoder = decoding.createDecoder(data);
        const msgType = decoding.readVarUint(decoder);

        if (msgType === MSG_SYNC) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_SYNC);
          syncProtocol.readSyncMessage(decoder, encoder, doc, 'ws-remote');
          if (encoding.length(encoder) > 1) {
            ws.send(encoding.toUint8Array(encoder));
          }
        } else if (msgType === MSG_AWARENESS) {
          const update = decoding.readVarUint8Array(decoder);
          awarenessProtocol.applyAwarenessUpdate(awareness, update, 'ws-remote');
        } else if (msgType === MSG_AI_UPDATE) {
          // Apply AI updates with origin 'ai' so every user's UndoManager can undo them!
          const update = decoding.readVarUint8Array(decoder);
          Y.applyUpdate(doc, update, 'ai');
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (!disposed) {
          setStatus('offline');
          const delay = Math.min(1000 * 2 ** attempt, 10_000);
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const onDocUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === 'ws-remote' || origin === 'ai' || origin === idb) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.writeUpdate(encoder, update);
        ws.send(encoding.toUint8Array(encoder));
      }
    };

    const onAwarenessUpdate = ({
      added,
      updated,
      removed,
    }: {
      added: number[];
      updated: number[];
      removed: number[];
    }) => {
      const changed = added.concat(updated, removed);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_AWARENESS);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(awareness, changed)
        );
        ws.send(encoding.toUint8Array(encoder));
      }

      const nextCursors: RemoteCursor[] = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === doc.clientID) return;
        const u = state.user as { userId: string; name: string; color: string } | undefined;
        const cursor = state.cursor as { x: number; y: number } | undefined;
        if (u && cursor) {
          nextCursors.push({
            clientId,
            userId: u.userId,
            name: u.name,
            color: u.color,
            x: cursor.x,
            y: cursor.y,
          });
        }
      });
      setCursors(nextCursors);
    };

    doc.on('update', onDocUpdate);
    awareness.on('update', onAwarenessUpdate);
    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      doc.off('update', onDocUpdate);
      awareness.off('update', onAwarenessUpdate);
      objectsMap.unobserveDeep(updateObjects);
      wsRef.current?.close();
      void idb.destroy();
      awareness.destroy();
      undoManager.destroy();
      doc.destroy();
    };
  }, [boardId, doc, awareness, undoManager, user?.id, user?.name, userColor]);

  const upsertObject = (obj: Partial<BoardObject> & { id: string }) => {
    const objectsMap = getObjectsMap(doc);
    doc.transact(() => {
      let yObj = objectsMap.get(obj.id);
      if (!yObj || !(yObj instanceof Y.Map)) {
        yObj = new Y.Map<unknown>();
        objectsMap.set(obj.id, yObj);
      }
      writeObjectToYMap(yObj, { ...obj, updatedAt: Date.now() });
    }, 'local');
  };

  const deleteObjects = (ids: string[]) => {
    const objectsMap = getObjectsMap(doc);
    doc.transact(() => {
      for (const id of ids) {
        objectsMap.delete(id);
      }
    }, 'local');
  };

  const setCursor = (x: number, y: number) => {
    awareness.setLocalStateField('cursor', { x, y });
  };

  const undo = () => undoManager.undo();
  const redo = () => undoManager.redo();

  return {
    objects,
    cursors,
    status,
    wakingServer,
    canUndo,
    canRedo,
    upsertObject,
    deleteObjects,
    setCursor,
    undo,
    redo,
  };
}
