# Architecture

## Current implementation — P0.5

pnpm 9.15.4 monorepo, Node 22.13+ (22.x recommended; Node 24+ accepted):

- `apps/web`: Vue 3/Vite 7/strict TypeScript, Pinia, Router, Tailwind 4, light/dark themes, responsive navigation and installable PWA. Overview retains labelled fictional data. Studio contains Voice Studio and Content Engine; Library shows authorized saved local audio separately from demo productions.
- `apps/api`: Fastify 5, Zod server env validation, dotenv from API working directory, tsx development and tsup production ESM with bundled shared workspace sources. Real ElevenLabs operations run only here. `music-metadata` measures duration from returned MP3 frames; the browser can also read the file's audio metadata.
- `packages/core`: shared navigation, channel and voice schemas. Incoming requests, provider payloads, API responses and frontend responses are validated. English channel defaults to Extraordinary Earth.
- `packages/integrations`: real ElevenLabs and OpenAI fetch adapters plus future-provider mocks. No SDK retry behavior. Fixed official provider origin, redirect rejection, bounded response sizes, request deadlines, concurrency and sanitized typed errors.
- `apps/worker`: future job contracts only; no queue or runtime. No Supabase or worker runtime.

```mermaid
flowchart LR
  UI[Vue / Voice Studio] -->|same-origin /api| Proxy[Vite loopback proxy]
  Proxy --> API[Node / local authorization]
  API --> OpenAI[OpenAI Responses adapter]
  API --> Content[Private production versions / request reservations]
  API --> Provider[ElevenLabs adapter]
  Provider -->|explicit read or confirmed generation| EL[Official ElevenLabs API]
  API --> Store[Private local MP3 / metadata / deduplication ledger]
  Core[Shared Zod contracts] -.-> UI
  Core -.-> API
```

## HTTP boundaries

Public local endpoints make no provider calls: `GET /api/health` (v0.5.0, `local-workspace`), `/api/channels`, `/api/integrations` (cached/configured states; `mixed` real/mock sources) and `/api/elevenlabs/config` (non-secret readiness/limits only).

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

Supabase PostgreSQL/Auth/Storage with RLS, durable jobs/leases, FFmpeg, budgets, approvals and publishing reconciliation remain future work. Manual import remains a first-class planned path. Productions stay separate from platform publications. Hosting and exact queue implementation are unselected. Stop at P0.5; Flow/Veo integration has not started.

## P0.5 Content Engine

`/content` provides local package editing/versions/exports, with `/economy` and Settings showing real local usage records. `packages/core/content.ts` owns brief/package/version/usage schemas, generic channel profiles, narration metrics and timing/coverage checks. Extraordinary Earth defaults are data, not provider-specific branches. Future scene prompts and stable production/version IDs prepare media/render/publishing adapters without implementing them.

Public `GET /api/openai/config` exposes non-secret readiness, allowlisted models and limits. Protected routes reuse local token/Host/Origin/Fetch Metadata checks: `POST /api/openai/verify`, `POST /api/content/quote`, `/api/content/generate`, `/api/content/productions`, `/api/content/productions/:id/save`, `/api/content/channels/:id/defaults`; `GET /api/content/workspace` returns authorized productions, profiles and local Economy records. Local draft/save/read needs no provider key. Quote is local computation; verification is explicit read-only model retrieval.

OpenAI calls the official Responses endpoint with strict JSON Schema, `store:false`, standard service tier, no tools/history and a bounded output ceiling. The default supported efficient text model is `gpt-6.1-terra` with reasoning disabled; custom models must support the requested parameters. Complete request bytes plus a conservative framing allowance bound input before dispatch. Responses are bounded to 2 MiB and sanitized; no SDK retries or automatic paid calls.

A separate private `CONTENT_DATA_DIR` holds production snapshots, profiles, request receipts and a persistent fingerprint key. An exclusive directory lock serializes mutations and budget reservations. Under the lock: validate/version-check → price/check UTC monthly budget → write durable UUID/fingerprint/reservation → one paid request → validate structure/timing/usage → append content version → atomically finalize receipt. Crash/unknown outcomes retain reservations and block duplicates. A stale crash lock fails closed until owner review. Model/token mismatches prevent further spending pending review. This remains a local single-owner store, not a durable job system.

Voice transfer saves the production first, carries complete narration and production/version/channel references in Pinia memory, then opens Voice Studio without provider calls. No splitting/truncation. The voice API validates origin references and retains them on audio metadata; older audio records with no origin still load. Default voice IDs are channel configuration, used only when available. Owner env files and existing voice assets are preserved.

Production files necessarily contain script/brief text. Usage receipts and logs do not. API/private responses remain no-store and outside the PWA cache. Actual billing/account balances are unavailable; Economy distinguishes reservations, provider token counts and conservative token-based cost estimates.

Vite development HTTP file access is restricted to web sources, shared browser schemas and dependencies; API sources, environment files and `.data` are excluded. Keep custom private data directories outside browser-source/dependency roots. This prevents development file serving from bypassing API authorization. Production preview serves built static files only.
