# Architecture

## Current implementation — P0.4

pnpm 9.15.4 monorepo, Node 22.13+ (22.x recommended; Node 24+ accepted):

- `apps/web`: Vue 3/Vite 7/strict TypeScript, Pinia, Router, Tailwind 4, light/dark themes, responsive navigation and installable PWA. Overview retains labelled fictional data. Studio contains real Voice Studio; Library shows authorized saved local audio separately from demo productions.
- `apps/api`: Fastify 5, Zod server env validation, dotenv from API working directory, tsx development and tsup production ESM with bundled shared workspace sources. Real ElevenLabs operations run only here. `music-metadata` measures duration from returned MP3 frames; the browser can also read the file's audio metadata.
- `packages/core`: shared navigation, channel and voice schemas. Incoming requests, provider payloads, API responses and frontend responses are validated. English channel defaults to Extraordinary Earth.
- `packages/integrations`: real ElevenLabs fetch adapter plus future-provider mocks. No SDK retry behavior. Fixed official provider origin, redirect rejection, bounded response sizes, request deadlines, concurrency and sanitized typed errors.
- `apps/worker`: future job contracts only; no queue or runtime. No Supabase, OpenAI implementation or other infrastructure.

```mermaid
flowchart LR
  UI[Vue / Voice Studio] -->|same-origin /api| Proxy[Vite loopback proxy]
  Proxy --> API[Node / local authorization]
  API --> Provider[ElevenLabs adapter]
  Provider -->|explicit read or confirmed generation| EL[Official ElevenLabs API]
  API --> Store[Private local MP3 / metadata / deduplication ledger]
  Core[Shared Zod contracts] -.-> UI
  Core -.-> API
```

## HTTP boundaries

Public local endpoints make no provider calls: `GET /api/health` (v0.4.0, `local-workspace`), `/api/channels`, `/api/integrations` (cached/configured states; `mixed` real/mock sources) and `/api/elevenlabs/config` (non-secret readiness/limits only).

Protected endpoints require a separate Bearer `LOCAL_ACCESS_TOKEN`:

| Endpoint                                     | Action                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `POST /api/elevenlabs/verify`                | Explicit read-only voices/models/subscription verification with independent permission results       |
| `GET /api/elevenlabs/voices?nextPageToken=…` | Next voice page                                                                                      |
| `GET /api/elevenlabs/subscription`           | Read a fresh account usage snapshot                                                                  |
| `POST /api/voice/generations`                | Validated, confirmed and deduplicated generation; additionally requires enable flag and provider key |
| `GET /api/voice/history?channelId=…`         | Latest 100 local attempts for a valid channel                                                        |
| `GET /api/voice/assets/:id/audio`            | Authorized MP3 read/download                                                                         |
| `POST /api/voice/assets/:id/save`            | Mark successful local audio as a Library asset                                                       |

Read-only verification does not claim permission to synthesize. Missing subscription permission is represented separately from voice/model availability. Model controls follow reported capabilities and documented model families; unknown models use provider defaults rather than invented setting support.

## Paid operation lifecycle

Validate input and local limits → verify current voice/model with read-only preflight → reserve disk capacity → write exclusive UUID record and atomic fingerprint reservation → log safe attempt metadata → send one paid MP3 request → save audio → measure duration → atomically update success metadata → expose playback/download/save.

Only one generation can run at a time, with no queue. Provider concurrency defaults to two (configurable 1–4). Read timeout defaults to 10 seconds; generation timeout to 60 seconds. Reads and audio bodies are bounded to 2 MiB and 10 MiB respectively; error bodies to 64 KiB. No request is retried automatically.

The persistent HMAC key is independent of credentials, so token/key rotation does not reset deduplication. A successful UUID replay returns the stored result. Conflicting UUIDs or identical normalized input under another UUID are blocked. Pending/interrupted and uncertain outcomes remain blocked after restart; timeout does not prove no billing. The ledger is deliberately conservative even for definite provider errors. One API process per data directory is the supported operating model; this is not a distributed queue or full exactly-once guarantee.

## Security, privacy and PWA

- Bind addresses and allowed origins are loopback only. Exact Host validation prevents alternate-host access; browser Origin and Fetch Metadata checks reject cross-origin requests. Mutations require an allowed Origin even for native clients. No CORS grants are configured.
- Every protected voice read/write requires the separate local Bearer token. Tokens and provider keys must differ. The token lives only in browser memory; the provider key is never returned. Audio is fetched with authorization into a Blob URL, never a token-bearing query string.
- Global error handling returns static typed errors, never raw provider responses. Request body/header logging is disabled/redacted. Usage logs contain ID/channel/model/count/time/status/reported cost only, not scripts.
- `.env` files and `.data/` are ignored. Data directories/files use restrictive permissions. Local metadata has no script text. Returned MP3s contain the narration; provider-side retention follows the owner's account settings.
- Every API response uses `no-store` and `nosniff`. PWA precaches only static assets and safe demo fixtures. API navigation fallback and runtime caching remain disabled; no authenticated history, balance, audio or script is cached by the service worker.
- Local authorization is not workspace authentication, tenant isolation or a deployment security model. Keep local until those later milestones.

## Deferred architecture

Supabase PostgreSQL/Auth/Storage with RLS, durable jobs/leases, FFmpeg, budgets, approvals and publishing reconciliation remain future work. Manual import remains a first-class planned path. Productions stay separate from platform publications. Hosting and exact queue implementation are unselected. Stop at P0.4; OpenAI integration has not started.
