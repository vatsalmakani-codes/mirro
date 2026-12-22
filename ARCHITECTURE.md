# Mirro Architecture

## 1. Multi-Service Overview

```
Web Client (React + 2D Canvas + Yjs + IndexedDB)
   │  REST (HTTPS)                   │  WebSocket (Yjs sync + awareness)
   ▼                                 ▼
API & Sync Server (Fastify + Yjs RoomManager) ◄──► Redis Pub/Sub (Multi-Instance)
   │                                 │
   │ Enqueue AI job (mirro:ai:queue) │ Snapshots + Incremental Updates
   ▼                                 ▼
Async AI Worker (Gemini)        PostgreSQL 16
   │
   └──► POST /internal/ai/apply (applies CRDT edits with origin 'ai')
```

## 2. CRDT Conflict Resolution

Mirro uses **Yjs** (`Y.Doc` with a top-level `Y.Map<Y.Map<unknown>>` keyed by object UUID).
- Concurrent edits to different objects merge without conflict.
- Concurrent edits to different fields of the same object (e.g., User A updates `x, y` while User B updates `text`) merge cleanly at the field level.
- Concurrent edits to the same field resolve deterministically via Yjs Lamport timestamps and client ID ordering.
- Offline edits are stored in `y-indexeddb` and merged automatically upon WebSocket reconnect using Yjs state-vector synchronization (`SyncStep1` / `SyncStep2`).
- REST test hooks (`POST` / `PATCH /api/boards/:boardId/objects`) mutate the exact same live `Y.Doc` room on the server, broadcasting updates to all connected browsers in real time.

## 3. Snapshots & Incremental Updates

- Every `Y.Doc` update is persisted incrementally in `board_updates` (`BYTEA`).
- Every 50 incremental updates (or when a room unloads, or on manual checkpoint), `BoardRoom.compactSnapshot()` writes a full `Y.encodeStateAsUpdate(doc)` to `board_snapshots` inside a PostgreSQL transaction and deletes the compacted rows from `board_updates`.
- A 2,000-object board loads from a single snapshot row + any trailing updates in under 400ms.
- Version history restore decodes the target `board_snapshots` row and reconciles `objectsMap` inside a single CRDT transaction so all connected clients see the restore live.

## 4. How AI Edits Stay Undoable for Everyone

- The async AI worker (`apps/worker`) posts generated shapes, connectors, or cluster frames to `/internal/ai/apply`.
- The server mutates the room's `Y.Doc` inside `room.doc.transact(..., 'ai')`.
- `BoardRoom` broadcasts updates with origin `'ai'` over a dedicated WebSocket message frame (`MSG_AI_UPDATE`).
- Each client applies `MSG_AI_UPDATE` via `Y.applyUpdate(doc, bytes, 'ai')`.
- Client `Y.UndoManager` instances are configured with `trackedOrigins: new Set([null, 'local', 'ai'])`. This keeps User A's and User B's manual edits isolated on their own undo stacks while allowing **every** connected editor to undo/redo AI-generated edits.

## 5. Server-Side RBAC

Roles (`owner > editor > commenter > viewer`) are enforced on every REST endpoint and on WebSocket sync frames (`MSG_SYNC` updates from `viewer` or `commenter` sockets are dropped server-side).
