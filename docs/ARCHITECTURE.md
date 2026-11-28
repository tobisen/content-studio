# Architecture

## Implemented in P0.3

A pnpm 9.15.4 monorepo on Node 22.13+ (22.x recommended; Node 24+ accepted):

- `apps/web`: Vue 3, Vite 7, strict TypeScript, Pinia, Vue Router, Tailwind 4, Lucide icons and `vite-plugin-pwa`/Workbox. Responsive fixed desktop sidebar and mobile drawer with keyboard focus handling. Routes share a shell and load lazily. Light/dark and selected-channel preferences persist in localStorage with a safe fallback when storage is denied.
- `apps/api`: Fastify 5, Zod environment validation before listen, dotenv loaded from the API working directory, tsx development and tsup ESM production bundle. Workspace source packages are bundled into the API; production runs on Node without a TypeScript loader. Graceful SIGINT/SIGTERM close.
- `apps/worker`: compilable future job envelope, state and handler interfaces. No queue, polling or job execution.
- `packages/core`: Zod schemas for health, channels and provider status; typed product navigation and initial/demo channel fixtures.
- `packages/integrations`: capability, status, usage, typed error and provider interfaces; mock status adapters only. Unknown usage is `null`, never an invented zero.

```mermaid
flowchart LR
  UI[Vue PWA / Pinia] -->|same-origin /api| Vite[Vite dev or local preview proxy]
  Vite --> API[Loopback Fastify API]
  API --> Mock[Mock provider registry]
  Core[Shared Zod contracts] -.-> UI
  Core -.-> API
  Core -.-> Mock
  Worker[Worker contracts — inactive]
```

`GET /api/health` returns `{ status: 'ok', service: 'content-studio-api', version: '0.3.0', mode: 'local-demo' }`. `GET /api/channels` returns the initial Extraordinary Earth channel and a separately labelled demo workspace. `GET /api/integrations` returns seven mock statuses, all not configured. Other paths/methods have no production behavior. No remote provider SDKs or keys are loaded.

The frontend validates API responses with shared schemas, enforces a five-second fetch timeout, handles loading/unavailable states and retries all foundation endpoints. Static demo content stays available if the API fails. Failed refreshes clear provider statuses rather than showing stale connection claims.

## Local security and PWA boundaries

The API accepts loopback bind addresses only. No CORS access is enabled, no write/generation endpoints exist, and API responses carry `Cache-Control: no-store` and `nosniff`. This is **not** an authentication boundary; the application remains local-only. Future remote use requires authorization and deployment design.

Only bundled static assets, app shell and demo fixtures are precached. No runtime caching is configured. Service worker navigation fallback explicitly excludes `/api` paths. Preferences contain no secrets. Environment values are validated server-side and invalid values are never included in configuration errors. `.env` files are ignored; `.env.example` has no credentials. The update flow prompts before activating a new worker/reloading.

## Deferred architecture

Later: Supabase PostgreSQL/Auth/Storage with workspace RLS, server-side credentials, FFmpeg worker in Docker and a PostgreSQL-backed durable queue. Persist job states, idempotency keys, retry limits, leases and audit events; reconcile ambiguous publish outcomes before retry. Keep credentials and paid calls server-side. Manual import remains a first-class path. Separate productions from platform publications. Prefer EU region where available. Hosting, queue implementation and migrations remain unselected; no additional infrastructure is provisioned in foundation.
