import crypto from 'node:crypto';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { Redis } from 'ioredis';
import type { WebSocket } from 'ws';
import { pool } from '../db/index.js';
import type { BoardRole } from '@mirro/shared';
import { canEdit } from '@mirro/shared';

export const MSG_SYNC = 0;
export const MSG_AWARENESS = 1;
export const MSG_AI_UPDATE = 10;

const COMPACT_THRESHOLD = 50;

export interface ClientMeta {
  ws: WebSocket;
  userId: string;
  userName: string;
  role: BoardRole;
  controlledIds: Set<number>;
}

export class BoardRoom {
  public readonly boardId: string;
  public readonly doc: Y.Doc;
  public readonly awareness: awarenessProtocol.Awareness;
  public readonly clients = new Map<WebSocket, ClientMeta>();
  private updatesSinceSnapshot = 0;
  private lastPersistedUpdateId = 0;
  private compacting = false;
  private destroyTimer: NodeJS.Timeout | null = null;

  constructor(
    boardId: string,
    private readonly instanceId: string,
    private readonly redisPub: Redis | null,
    private readonly onDestroy: (boardId: string) => void
  ) {
    this.boardId = boardId;
    this.doc = new Y.Doc();
    this.awareness = new awarenessProtocol.Awareness(this.doc);

    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      this.handleDocUpdate(update, origin);
    });

    this.awareness.on(
      'update',
      (
        { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown
      ) => {
        const changedClients = added.concat(updated, removed);
        if (origin !== 'redis') {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_AWARENESS);
          encoding.writeVarUint8Array(
            encoder,
            awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
          );
          const msg = encoding.toUint8Array(encoder);
          this.broadcast(msg, origin instanceof Object && 'ws' in origin ? (origin as ClientMeta).ws : undefined);

          if (this.redisPub) {
            const payload = JSON.stringify({
              instanceId: this.instanceId,
              type: 'awareness',
              data: Buffer.from(
                awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
              ).toString('base64'),
            });
            void this.redisPub.publish(`mirro:board:${this.boardId}`, payload);
          }
        } else {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_AWARENESS);
          encoding.writeVarUint8Array(
            encoder,
            awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
          );
          this.broadcast(encoding.toUint8Array(encoder));
        }
      }
    );
  }

  public async loadFromDb(): Promise<void> {
    const snapRes = await pool.query<{ snapshot: Buffer; created_at: Date }>(
      `SELECT snapshot, created_at FROM board_snapshots
       WHERE board_id = $1
       ORDER BY version DESC, created_at DESC
       LIMIT 1`,
      [this.boardId]
    );

    if (snapRes.rows.length > 0) {
      Y.applyUpdate(this.doc, new Uint8Array(snapRes.rows[0].snapshot), 'db-load');
    }

    const updatesRes = await pool.query<{ id: string; update_data: Buffer }>(
      `SELECT id, update_data FROM board_updates
       WHERE board_id = $1
       ORDER BY id ASC`,
      [this.boardId]
    );

    for (const row of updatesRes.rows) {
      Y.applyUpdate(this.doc, new Uint8Array(row.update_data), 'db-load');
      this.lastPersistedUpdateId = Math.max(this.lastPersistedUpdateId, Number(row.id));
    }
    this.updatesSinceSnapshot = updatesRes.rows.length;
  }

  private handleDocUpdate(update: Uint8Array, origin: unknown): void {
    if (origin === 'db-load') return;

    const isAi = origin === 'ai';
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, isAi ? MSG_AI_UPDATE : MSG_SYNC);
    if (isAi) {
      encoding.writeVarUint8Array(encoder, update);
    } else {
      syncProtocol.writeUpdate(encoder, update);
    }
    const message = encoding.toUint8Array(encoder);

    const senderWs =
      origin && typeof origin === 'object' && 'ws' in origin
        ? (origin as ClientMeta).ws
        : undefined;
    this.broadcast(message, senderWs);

    if (origin !== 'redis') {
      void this.persistUpdate(update);

      if (this.redisPub) {
        const payload = JSON.stringify({
          instanceId: this.instanceId,
          type: isAi ? 'ai_update' : 'update',
          data: Buffer.from(update).toString('base64'),
        });
        void this.redisPub.publish(`mirro:board:${this.boardId}`, payload);
      }
    }
  }

  private async persistUpdate(update: Uint8Array): Promise<void> {
    try {
      const res = await pool.query<{ id: string }>(
        `INSERT INTO board_updates (board_id, update_data) VALUES ($1, $2) RETURNING id`,
        [this.boardId, Buffer.from(update)]
      );
      if (res.rows[0]) {
        this.lastPersistedUpdateId = Math.max(this.lastPersistedUpdateId, Number(res.rows[0].id));
      }
      this.updatesSinceSnapshot += 1;
      if (this.updatesSinceSnapshot >= COMPACT_THRESHOLD && !this.compacting) {
        void this.compactSnapshot();
      }
    } catch (err) {
      console.error(`[Room ${this.boardId}] Failed to persist update:`, err);
    }
  }

  public async compactSnapshot(label?: string, createdBy?: string): Promise<number> {
    if (this.compacting && !label) return 0;
    this.compacting = true;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const state = Buffer.from(Y.encodeStateAsUpdate(this.doc));
      const verRes = await client.query<{ max_ver: number | null }>(
        `SELECT MAX(version) as max_ver FROM board_snapshots WHERE board_id = $1`,
        [this.boardId]
      );
      const nextVer = (verRes.rows[0]?.max_ver ?? 0) + 1;
      await client.query(
        `INSERT INTO board_snapshots (board_id, snapshot, version, label, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [this.boardId, state, nextVer, label ?? null, createdBy ?? null]
      );
      if (this.lastPersistedUpdateId > 0) {
        await client.query(
          `DELETE FROM board_updates WHERE board_id = $1 AND id <= $2`,
          [this.boardId, this.lastPersistedUpdateId]
        );
      }
      await client.query(`UPDATE boards SET updated_at = NOW() WHERE id = $1`, [this.boardId]);
      await client.query('COMMIT');
      this.updatesSinceSnapshot = 0;
      return nextVer;
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`[Room ${this.boardId}] Snapshot compaction failed:`, err);
      throw err;
    } finally {
      client.release();
      this.compacting = false;
    }
  }

  public addClient(ws: WebSocket, userId: string, userName: string, role: BoardRole): void {
    if (this.destroyTimer) {
      clearTimeout(this.destroyTimer);
      this.destroyTimer = null;
    }

    const meta: ClientMeta = {
      ws,
      userId,
      userName,
      role,
      controlledIds: new Set(),
    };
    this.clients.set(ws, meta);

    // Send SyncStep1
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeSyncStep1(encoder, this.doc);
    this.send(ws, encoding.toUint8Array(encoder));

    // Send current awareness states
    const awarenessStates = this.awareness.getStates();
    if (awarenessStates.size > 0) {
      const awEncoder = encoding.createEncoder();
      encoding.writeVarUint(awEncoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        awEncoder,
        awarenessProtocol.encodeAwarenessUpdate(
          this.awareness,
          Array.from(awarenessStates.keys())
        )
      );
      this.send(ws, encoding.toUint8Array(awEncoder));
    }
  }

  public handleMessage(ws: WebSocket, data: Uint8Array): void {
    const meta = this.clients.get(ws);
    if (!meta) return;

    const decoder = decoding.createDecoder(data);
    const messageType = decoding.readVarUint(decoder);

    if (messageType === MSG_SYNC) {
      // Peek sync sub-type: 0=SyncStep1, 1=SyncStep2, 2=Update
      const pos = decoder.pos;
      const syncType = decoding.readVarUint(decoder);
      decoder.pos = pos;

      if ((syncType === 1 || syncType === 2) && !canEdit(meta.role)) {
        // Enforce server-side RBAC: viewers/commenters cannot mutate Y.Doc
        return;
      }

      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.readSyncMessage(decoder, encoder, this.doc, meta);
      if (encoding.length(encoder) > 1) {
        this.send(ws, encoding.toUint8Array(encoder));
      }
    } else if (messageType === MSG_AWARENESS) {
      const update = decoding.readVarUint8Array(decoder);
      awarenessProtocol.applyAwarenessUpdate(this.awareness, update, meta);
    }
  }

  public removeClient(ws: WebSocket): void {
    const meta = this.clients.get(ws);
    if (!meta) return;
    this.clients.delete(ws);

    if (meta.controlledIds.size > 0) {
      awarenessProtocol.removeAwarenessStates(
        this.awareness,
        Array.from(meta.controlledIds),
        null
      );
    }

    if (this.clients.size === 0) {
      this.destroyTimer = setTimeout(() => {
        if (this.clients.size === 0) {
          void this.compactSnapshot().catch(() => {});
          this.awareness.destroy();
          this.doc.destroy();
          this.onDestroy(this.boardId);
        }
      }, 30_000);
    }
  }

  public applyRemoteRedisMessage(type: string, base64Data: string): void {
    const bytes = new Uint8Array(Buffer.from(base64Data, 'base64'));
    if (type === 'update') {
      Y.applyUpdate(this.doc, bytes, 'redis');
    } else if (type === 'ai_update') {
      // Broadcast as MSG_AI_UPDATE to local clients too
      Y.applyUpdate(this.doc, bytes, 'redis');
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_AI_UPDATE);
      encoding.writeVarUint8Array(encoder, bytes);
      this.broadcast(encoding.toUint8Array(encoder));
    } else if (type === 'awareness') {
      awarenessProtocol.applyAwarenessUpdate(this.awareness, bytes, 'redis');
    }
  }

  private broadcast(message: Uint8Array, excludeWs?: WebSocket): void {
    for (const [clientWs] of this.clients) {
      if (clientWs !== excludeWs && clientWs.readyState === 1) {
        this.send(clientWs, message);
      }
    }
  }

  private send(ws: WebSocket, message: Uint8Array): void {
    try {
      if (ws.readyState === 1) {
        ws.send(message);
      }
    } catch {
      // Ignore send errors on closing sockets
    }
  }
}

export class RoomManager {
  private readonly rooms = new Map<string, BoardRoom>();
  private readonly loading = new Map<string, Promise<BoardRoom>>();
  public readonly instanceId = crypto.randomUUID();
  private redisPub: Redis | null = null;
  private redisSub: Redis | null = null;

  public async initRedis(redisUrl?: string): Promise<void> {
    if (!redisUrl) return;
    try {
      this.redisPub = new Redis(redisUrl, { maxRetriesPerRequest: 2 });
      this.redisSub = new Redis(redisUrl, { maxRetriesPerRequest: 2 });
      await this.redisSub.psubscribe('mirro:board:*');
      this.redisSub.on('pmessage', (_pattern, channel, message) => {
        const boardId = channel.replace('mirro:board:', '');
        const room = this.rooms.get(boardId);
        if (!room) return;
        try {
          const parsed = JSON.parse(message) as {
            instanceId: string;
            type: string;
            data: string;
          };
          if (parsed.instanceId === this.instanceId) return;
          room.applyRemoteRedisMessage(parsed.type, parsed.data);
        } catch {
          // Ignore malformed pubsub messages
        }
      });
      console.log(`[RoomManager] Redis pub/sub connected (instance ${this.instanceId})`);
    } catch (err) {
      console.warn('[RoomManager] Redis unavailable, running single-instance mode:', err);
      this.redisPub = null;
      this.redisSub = null;
    }
  }

  public async getOrCreateRoom(boardId: string): Promise<BoardRoom> {
    const existing = this.rooms.get(boardId);
    if (existing) return existing;

    const inflight = this.loading.get(boardId);
    if (inflight) return inflight;

    const promise = (async () => {
      const room = new BoardRoom(boardId, this.instanceId, this.redisPub, (id) => {
        this.rooms.delete(id);
      });
      await room.loadFromDb();
      this.rooms.set(boardId, room);
      this.loading.delete(boardId);
      return room;
    })();

    this.loading.set(boardId, promise);
    return promise;
  }

  public getRoomIfLoaded(boardId: string): BoardRoom | undefined {
    return this.rooms.get(boardId);
  }
}

export const roomManager = new RoomManager();
