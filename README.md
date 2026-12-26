# Mindora

[![CI](https://github.com/vatsalmakani-codes/mindora/actions/workflows/ci.yml/badge.svg)](https://github.com/vatsalmakani-codes/mindora/actions/workflows/ci.yml)

**Live App:** [https://mindora-vert.vercel.app/](https://mindora-vert.vercel.app/)  
**Repository:** [https://github.com/vatsalmakani-codes/mindora](https://github.com/vatsalmakani-codes/mindora)

Mindora is a realtime collaborative infinite-canvas whiteboard with offline-first CRDT synchronization, server-enforced role-based access control, an async AI facilitator, a Postgres-backed UX Research Studio (Card Sorting & Tree Testing), and personal task scheduling.

## Architecture

- `apps/web` — React + Vite + HTML5 2D Canvas client with `y-indexeddb` offline persistence, per-user `Y.UndoManager`, live cursors, minimap, templates, voice-to-sticky, and PNG/SVG/PDF export.
- `apps/server` — Fastify REST API + Yjs WebSocket sync server (`y-protocols/sync` & `awareness`) with PostgreSQL persistence, Redis Pub/Sub multi-instance fanout, Helmet, rate limiting, and Zod validation.
- `apps/worker` — Async AI worker consuming Redis queue jobs for sticky-note clustering, text-to-diagram generation, board summaries, and system design critiques via Gemini.
- `packages/shared` — Shared TypeScript types, RBAC permission checks, and Yjs `Y.Doc` object mappers.

## Local Development

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm dev
```

- Web studio: `http://localhost:5173`
- API & WebSocket server: `http://localhost:4000`

## Environment Flags

- `ENABLE_EVAL_HOOKS=true` — Enables `POST /api/eval/session` for automated multi-user evaluation.
- `GEMINI_API_KEY` — Google Gemini API key for the async AI worker (`apps/worker`).

## Running Tests

```bash
pnpm -r build
pnpm -r test
```

## Production Deployment

1. **Database & Redis** (Railway / Render / Neon + Upstash):
   - Provision PostgreSQL 16 and Redis 7.
2. **Backend Services** (Railway / Render):
   - Deploy `apps/server` using `Dockerfile.server` with env vars:
     - `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`, `ENABLE_EVAL_HOOKS=true`
   - Deploy `apps/worker` using `Dockerfile.worker` with env vars:
     - `DATABASE_URL`, `REDIS_URL`, `SERVER_URL=https://<your-server-url>`, `INTERNAL_AI_SECRET=<separate-strong-secret>`, `GEMINI_API_KEY=<your-key>`
3. **Frontend** (Vercel):
   - Set Root Directory to `apps/web`
   - Build Command: `cd ../.. && pnpm --filter @mirro/shared build && pnpm --filter @mirro/web build`
   - Output Directory: `dist`
   - Env vars: `VITE_API_URL=https://<your-server-url>`, `VITE_WS_URL=wss://<your-server-url>`

## Requirements Coverage

| Category | Feature | Implementation |
| :--- | :--- | :--- |
| **M1** | Workspaces, Auth & RBAC | JWT auth, workspaces, share links, server-enforced `owner / editor / commenter / viewer` roles |
| **M2** | Infinite Canvas | Pan/zoom, sticky notes, rect, ellipse, text, connectors, frames, multi-select, per-user Undo/Redo |
| **M3** | Realtime Collaboration | Yjs CRDT sync, live cursors & names, 10+ concurrent editors, `y-indexeddb` offline auto-merge |
| **M4** | Persistence & History | PostgreSQL incremental updates + snapshot compaction, version restore, `<2s` load at 2,000 objects |
| **M5** | Comments & Mentions | Object-anchored threaded comments, `@mentions`, resolve toggle, and in-app notifications |
| **M6** | AI Facilitator | Async Redis worker + local fallbacks for clustering, text-to-diagram, & summary (CRDT + undoable) |
| **G1 / G2** | Export, Templates & Perf | Client-side PNG/SVG/PDF export, Retro/Journey/System templates, 2,000-object viewport culling |
| **Bonus** | Voice, Critique & Scaling | Web Speech API voice-to-sticky, AI system critique comments, 2-instance Redis Pub/Sub scaling |



## System Architecture

```mermaid
flowchart LR
  Web["Web Client (apps/web)\nReact + 2D Canvas + Yjs + IndexedDB"]
  Server["API & Sync Server (apps/server)\nFastify + Yjs WebSocket + RBAC"]
  Redis["Redis\nPub/Sub + AI Job Queue"]
  Worker["Async AI Worker (apps/worker)\nGemini + Local Fallbacks"]
  DB["PostgreSQL (Neon)\nSnapshots + Incremental Updates"]

  Web <-->|"REST + WS (Yjs Sync)"| Server
  Server <-->|"Snapshots & Updates"| DB
  Server <-->|"Enqueue / PubSub"| Redis
  Redis <-->|"Process Jobs"| Worker
  Worker -->|"CRDT Mutation (INTERNAL_AI_SECRET)"| Server
```

## Eval Hooks Reference (`ENABLE_EVAL_HOOKS=true`)

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/eval/session` | `POST` | Creates a board with 4 users (`owner_token`, `editor_token`, `commenter_token`, `viewer_token`) |
| `/api/boards/:boardId/objects` | `GET` | Returns `{"objects": [...]}` from the live Yjs `Y.Doc` |
| `/api/boards/:boardId/objects` | `POST` | Creates an object (`sticky\|rect\|ellipse\|text\|connector\|frame`) via CRDT (`403` for commenter/viewer) |
| `/api/boards/:boardId/objects/:id` | `PATCH` | Updates object fields via the same Yjs `Y.Doc` & broadcasts live |

## Zero-Cost Deployment Guide ($0 / No Credit Card)

1. **PostgreSQL**: Create a free database on **Neon** (`DATABASE_URL`).
2. **Redis**: Create a free Redis instance on **Upstash** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, or `REDIS_URL`).
3. **Backend (`apps/server`)**: Deploy on **Render** Free Web Service (`pnpm --filter @mirro/server build` → `pnpm --filter @mirro/server start`), setting `JWT_SECRET`, `INTERNAL_AI_SECRET`, `DATABASE_URL`, and `GEMINI_API_KEY` (Google AI Studio Free Tier).
4. **Frontend (`apps/web`)**: Deploy on **Vercel** Hobby (`pnpm --filter @mirro/web build`, output `apps/web/dist`), setting `VITE_API_URL` and `VITE_WS_URL` to your Render URL.

## Test Logins & Evaluation Access

- **Interactive UI**: Register any new account at [https://mindora-vert.vercel.app](https://mindora-vert.vercel.app) (auto-creates a personal workspace and assigns `owner` role).
- **Automated Role Tokens (`ENABLE_EVAL_HOOKS=true`)**:
  ```bash
  curl -X POST https://<your-server-url>/api/eval/session
  ```
  Returns `board_id`, `owner_token`, `editor_token`, `commenter_token`, and `viewer_token` for testing all 4 RBAC roles.

## AI Usage Log

- **Development Assistance**: Used AI coding assistants for initial monorepo scaffolding, Vitest concurrency test generation, and UI/UX refactoring, with all code reviewed, tested, and verified locally and in CI.
- **Runtime AI Facilitator**: Uses Google Gemini Free Tier (`apps/worker`) with deterministic local fallbacks (`apps/web/src/utils/localAi.ts`) for sticky-note clustering, text-to-diagram generation, board summaries, and design critiques.

