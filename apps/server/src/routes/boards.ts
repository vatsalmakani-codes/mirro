import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import * as Y from 'yjs';
import type { BoardObject, ObjectType } from '@mirro/shared';
import {
  canEdit,
  canView,
  docToObjectsArray,
  getObjectsMap,
  writeObjectToYMap,
  yMapToBoardObject,
} from '@mirro/shared';
import { pool } from '../db/index.js';
import { authenticate, getBoardRole } from '../auth/middleware.js';
import { roomManager } from '../yjs/roomManager.js';
import {
  createObjectSchema,
  patchObjectSchema,
  uuidSchema,
} from '../validation/schemas.js';

const VALID_TYPES = new Set<ObjectType>([
  'sticky',
  'rect',
  'ellipse',
  'text',
  'connector',
  'frame',
]);

export async function boardRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: { boardId: string } }>(
    '/api/boards/:boardId/objects',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedBoard = uuidSchema.safeParse(request.params.boardId);
      if (!parsedBoard.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedBoard.data;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const room = await roomManager.getOrCreateRoom(boardId);
      const objects = docToObjectsArray(room.doc);
      return { objects };
    }
  );

  app.post<{
    Params: { boardId: string };
    Body: Partial<BoardObject>;
  }>(
    '/api/boards/:boardId/objects',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedBoard = uuidSchema.safeParse(request.params.boardId);
      if (!parsedBoard.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedBoard.data;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden: editor role required' });
      }

      const parsedBody = createObjectSchema.safeParse(request.body ?? {});
      if (!parsedBody.success) {
        return reply.code(400).send({ error: parsedBody.error.issues[0]?.message || 'Invalid object' });
      }
      const body = parsedBody.data;
      const type = body.type;

      const room = await roomManager.getOrCreateRoom(boardId);
      const id = body.id || crypto.randomUUID();
      const objectsMap = getObjectsMap(room.doc);

      room.doc.transact(() => {
        const yObj = new Y.Map<unknown>();
        writeObjectToYMap(yObj, {
          type,
          x: body.x ?? 0,
          y: body.y ?? 0,
          w: body.w ?? (type === 'sticky' ? 180 : 160),
          h: body.h ?? (type === 'sticky' ? 140 : 100),
          text: body.text ?? '',
          color: body.color,
          strokeColor: body.strokeColor,
          fontSize: body.fontSize,
          fromId: body.fromId,
          toId: body.toId,
          zIndex: body.zIndex ?? objectsMap.size + 1,
          frameId: body.frameId,
          createdBy: request.user.id,
          updatedAt: Date.now(),
        });
        objectsMap.set(id, yObj);
      }, 'api');

      return reply.code(201).send({ id });
    }
  );

  app.patch<{
    Params: { boardId: string; objectId: string };
    Body: Partial<BoardObject>;
  }>(
    '/api/boards/:boardId/objects/:objectId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedBoard = uuidSchema.safeParse(request.params.boardId);
      if (!parsedBoard.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedBoard.data;
      const { objectId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden: editor role required' });
      }

      const parsedBody = patchObjectSchema.safeParse(request.body ?? {});
      if (!parsedBody.success) {
        return reply.code(400).send({ error: parsedBody.error.issues[0]?.message || 'Invalid patch' });
      }

      const room = await roomManager.getOrCreateRoom(boardId);
      const objectsMap = getObjectsMap(room.doc);
      const yObj = objectsMap.get(objectId);
      if (!yObj || !(yObj instanceof Y.Map)) {
        return reply.code(404).send({ error: 'Object not found' });
      }

      room.doc.transact(() => {
        writeObjectToYMap(yObj, {
          ...parsedBody.data,
          updatedAt: Date.now(),
        });
      }, 'api');

      return { object: yMapToBoardObject(objectId, yObj) };
    }
  );

  app.delete<{ Params: { boardId: string; objectId: string } }>(
    '/api/boards/:boardId/objects/:objectId',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsedBoard = uuidSchema.safeParse(request.params.boardId);
      if (!parsedBoard.success) {
        return reply.code(400).send({ error: 'Invalid board ID' });
      }
      const boardId = parsedBoard.data;
      const { objectId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden: editor role required' });
      }

      const room = await roomManager.getOrCreateRoom(boardId);
      const objectsMap = getObjectsMap(room.doc);
      if (!objectsMap.has(objectId)) {
        return reply.code(404).send({ error: 'Object not found' });
      }

      room.doc.transact(() => {
        objectsMap.delete(objectId);
      }, 'api');

      return { deleted: true };
    }
  );

  // Version history: list snapshots
  app.get<{ Params: { boardId: string } }>(
    '/api/boards/:boardId/history',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canView(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const res = await pool.query(
        `SELECT s.id, s.version, s.label, s.created_at, u.name AS created_by_name
         FROM board_snapshots s
         LEFT JOIN users u ON u.id = s.created_by
         WHERE s.board_id = $1
         ORDER BY s.version DESC, s.created_at DESC
         LIMIT 50`,
        [boardId]
      );
      return { versions: res.rows };
    }
  );

  // Create manual checkpoint
  app.post<{ Params: { boardId: string }; Body: { label?: string } }>(
    '/api/boards/:boardId/history',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const room = await roomManager.getOrCreateRoom(boardId);
      const version = await room.compactSnapshot(
        request.body?.label || `Checkpoint`,
        request.user.id
      );
      return reply.code(201).send({ version });
    }
  );

  // Restore snapshot into live CRDT doc
  app.post<{ Params: { boardId: string; snapshotId: string } }>(
    '/api/boards/:boardId/history/:snapshotId/restore',
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { boardId, snapshotId } = request.params;
      const role = await getBoardRole(boardId, request.user.id);
      if (!canEdit(role)) {
        return reply.code(403).send({ error: 'Forbidden' });
      }

      const snapRes = await pool.query<{ snapshot: Buffer; version: number }>(
        `SELECT snapshot, version FROM board_snapshots WHERE id = $1 AND board_id = $2`,
        [snapshotId, boardId]
      );
      if (snapRes.rows.length === 0) {
        return reply.code(404).send({ error: 'Snapshot not found' });
      }

      const targetDoc = new Y.Doc();
      Y.applyUpdate(targetDoc, new Uint8Array(snapRes.rows[0].snapshot));
      const targetObjects = docToObjectsArray(targetDoc);
      targetDoc.destroy();

      const room = await roomManager.getOrCreateRoom(boardId);
      const objectsMap = getObjectsMap(room.doc);

      room.doc.transact(() => {
        const existingKeys = Array.from(objectsMap.keys());
        for (const k of existingKeys) {
          objectsMap.delete(k);
        }
        for (const obj of targetObjects) {
          const yObj = new Y.Map<unknown>();
          writeObjectToYMap(yObj, obj);
          objectsMap.set(obj.id, yObj);
        }
      }, 'restore');

      await room.compactSnapshot(`Restored to v${snapRes.rows[0].version}`, request.user.id);
      return { restored: true, objectCount: targetObjects.length };
    }
  );
}
