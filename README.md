# Mirro

Mirro is a realtime collaborative infinite-canvas whiteboard with offline-first CRDT synchronization, server-enforced role-based access control, version history with snapshot compaction, threaded comments with `@mentions`, and an async AI facilitator.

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
     - `DATABASE_URL`, `REDIS_URL`, `SERVER_URL=https://<your-server-url>`, `INTERNAL_AI_SECRET=<same-as-JWT_SECRET>`, `GEMINI_API_KEY=<your-key>`
3. **Frontend** (Vercel):
   - Set Root Directory to `apps/web`
   - Build Command: `cd ../.. && pnpm --filter @mirro/shared build && pnpm --filter @mirro/web build`
   - Output Directory: `dist`
   - Env vars: `VITE_API_URL=https://<your-server-url>`, `VITE_WS_URL=wss://<your-server-url>`

