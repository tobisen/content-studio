# Architecture

## P0.6.3 verification correction — 2026-12-02

Result protocol v2 adds a strict counts/structure-only comparison report and explicit export sub-schema. The isolated page function constructs logical text from bounded BR/block/empty-paragraph structure and validates its rendered representation with a bounded state machine. Only one-for-one NBSP, canonical NFC, line endings and structurally justified paragraph separators qualify as representation-equivalent; no trimming, arbitrary whitespace folding or missing-word acceptance. Exact and equivalent outcomes are distinct across four phases, including replaced editor/style counts. Source text stays in the page; raw textContent is diagnostic counts only, never sole proof. Explicit BR insertion removes dependence on pre-wrap for line breaks, with the old complexity budget checked before editing. Consent binds exact raw and rendered snapshots. Export revalidates the separate schema/size/context/expiry and includes no prompt, HTML, identifiers or URL. Owner visible insertion is confirmed; live corrected verification remains pending. [Current contract/instructions](FLOW_PROMPT_INTEGRATION.md).

## P0.6.3 explicit prompt integration

`flow-prompt-contract.ts` validates closed text/request/result boundaries; `flow-prompt-session.ts` guards owning-window tab/permission, frame/origin/schema/epoch/deadlines and nonce-bound confirmation. `runFlowPageTask` reuses existing semantic evidence for a separate prompt-only uniqueness check, then performs only explicit Range/beforeinput/input editing of the observed main-frame light-DOM contenteditable host. Existing content is protected; immediate/blur/render read-back and explicit read-only re-verification disclose mismatches without retry. No picker dependency (unavailable live), generic bridge, credentials/production IDs in page or raw page text returned. Only selected text crosses after an explicit insert/verify action.

`App.vue` coordinates save/prepare/insert with existing revision-checked routes, context cancellation and copy fallback. `scene-workflow.ts` chooses another eligible local scene after successful import; preparation never approves footage or writes to Flow. No backend route/schema/permission change. [Full current contract, terms and owner smoke](FLOW_PROMPT_INTEGRATION.md). Earlier P0.6.2 boundaries below are historical where superseded; live insertion remains pending owner verification.

## P0.6.2.2 discovery and explicit identification

`flow-page.ts` is a self-contained function serialized by Chrome; its fixed scan/pick/nonce-cancel operations accept no selectors/scripts/URLs/credentials. `flow-diagnostic.ts` holds strict v2 closed-vocabulary schemas. `flow-session.ts` gates owning-window active Flow access, main-frame isolated execution, operation epoch/tab/URL/origin/category/schema and 5 s scan / 31 s picker deadlines. The paired UI invalidates reports on context, permission and session changes. No backend/auth/data changes or new permission.

Discovery includes localized English/Swedish semantics and unknown interactive aggregates, editor-first candidate passes, four video samples, bounded open-shadow/same-origin-frame traversal and explicit exclusions/limits. Picker hit-testing uses a temporary pointer shield above page/frame content, suppresses selection/keyboard events, records sanitized structure/ancestors and restores listeners/DOM through cancel/Escape/blur/pagehide/30 s watchdog (500 ms drain after selection). Cleanup injection is best-effort if Chrome has already revoked access; late results are rejected. Export-only reports expire after two minutes, capped at 50,000 characters. See [Flow Companion](FLOW_COMPANION.md) for exact limits and boundaries. No control activation, editor writes, generic bridge or insertion capability is introduced.

## P0.6.2 native Chrome access correction

Automatic `openPanelOnActionClick:true` reproduced the owner's hidden-URL failure under a real Chrome toolbar action. The worker now configures false and uses `action.onClicked` to open the panel in the action's window, preserving activeTab's ordinary grant path. `flow-access.ts` resolves the panel window and active tab without `tabs` permission or cached URLs and emits static typed errors for missing grant, missing URL/tab, unsupported origin, script failure, timeout and invalid response. No raw Chrome/page/validation error is rendered.

`FlowAccess.vue` requests only optional `https://flow.google.com/*` via Chrome's explicit runtime consent, directly from its Grant button. No automatic permission request or Google network operation. Saved page grants persist until revoked, independently of unchanged 30-minute backend pairing; revoking a saved grant does not necessarily revoke the original tab's temporary grant. Strict source URL/frame guards remain, as do all credential/data/import/no-spending boundaries. Native regression uses a disposable build differing only in loopback test port 5303 and Chrome's real action/panel targets against offline fixtures. It does not substitute a normal extension tab. Chrome consent completion and authenticated Flow UI remain owner verification.

## P0.6.2 Smart Interaction boundary

The existing extension gains one-shot owner-initiated `scripting`/`activeTab` diagnostics. `flow-page.ts` contains the self-contained collector; `flow-diagnostic.ts` validates its output. The scan is injected into the isolated main frame; `flow-session.ts` guards active URL, cancellation, frame, response schema/origin and five-second timeout. `FlowDiagnosticPanel.vue` discards reports on tab/context changes/disconnect/two-minute expiry and exports sanitized JSON only on a click. Generic semantic discovery returns closed-vocabulary structural evidence, never prompt/account values or URLs; v2 traversal limits and temporary picker behavior are specified above. No observer, messaging bridge or Google network call. No authenticated DOM capability is claimed from fixtures.

Guided queue uses the existing scene prompt/take/review/ready state. New scoped `POST /api/companion/prepare` accepts only production/version/scene and base revision, then marks an unselected prompted scene awaiting-generation under the media lock. It cannot approve, start generation or accept arbitrary states. Workspace responses additionally expose existing dated Flow estimate rates and owner-entered usage records; no provider calls or live settings/balance. All existing 30-minute pairing/Origin/Host/token scopes remain unchanged.

Single-file drop and chooser share the same private importer; external URLs and multiple drops are rejected. Save/copy/prepare combine owner operations; clean focus refresh is event-driven with no polling, and next unfinished combines refresh/selection without generation. No persistent database/schema migration or verified generation-settings metadata is added. Insertion, setting apply/read, operation monitoring and download observation remain disabled on documented evidence/permission blockers. [Current matrix and exact manual steps](FLOW_COMPANION.md). P0.7 has not started.

## P0.6.1 Companion boundary

`apps/extension` adds a Vite-built MV3 Vue side panel and tiny Chrome worker (toolbar-to-panel behavior only). No content scripts, remote code, generic messages or Google network client. The fixed loopback client uses shared strict schemas from `packages/core/companion.ts`. Flow URL recognition is isolated in `apps/extension/src/flow.ts`; missing/unverified DOM capabilities degrade to clipboard/manual import. See [FLOW_COMPANION.md](FLOW_COMPANION.md) for actual headers, platform docs, terms uncertainties and install steps.

The existing web API security policy is preserved. A separate `/api/companion/*` scope checks exact loopback Host and configured extension Origin, then a 30-minute in-memory hashed bearer issued only after explicit local-token authentication. Pairing defaults disabled, is rate-limited and bounded to eight sessions. All scoped routes are POST, so browser requests supply Origin; any preflight is exact and namespace-limited. General provider routes never accept a companion credential. There are no generation, payment, approval or publishing capabilities in this scope.

Scoped routes: `pair`, `disconnect`, `workspace` (productions/assets/file limit), `open` (existing version workspace), `prompt` (only the identified scene's two prompt texts under optimistic revision) and streamed `import`. Responses are schema validated and no-store. New prompt edits reset readiness and invalidate revision-based manifests; no take approval is copied. Imports reuse MediaService and compare expected project revision under the same media lock used for prompt-snapshot capture/storage. No separate production database. Media Studio deep links validate version/scene against saved production data, switch to its channel and require separate web authorization; credentials never appear in links.

Extension permissions are sidePanel/activeTab/clipboardWrite and 127.0.0.1 host access, with fixed port 3001 additionally constrained in code/CSP. No browser storage; panel unload/disconnect/expiry clears private state. No background timers except local session expiry, polling, automatic retry or paid dispatch. Existing content/voice/media bytes and ledgers are unchanged. P0.7 has not started.

## Current implementation — P0.6

pnpm 9.15.4 monorepo, Node 22.13+ (22.x recommended; Node 24+ accepted):

- `apps/web`: Vue 3/Vite 7/strict TypeScript, Pinia, Router, Tailwind 4, light/dark themes, responsive navigation and installable PWA. Overview retains labelled fictional data. Studio contains Voice Studio, Content Engine and Media Studio; Library shows authorized real productions/audio/media separately from demo examples.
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

Public local endpoints make no provider calls: `GET /api/health` (v0.6.0, `local-workspace`), `/api/channels`, `/api/integrations` (cached/configured states; `mixed` real/mock sources) and `/api/elevenlabs/config` (non-secret readiness/limits only).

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

Supabase PostgreSQL/Auth/Storage with RLS, durable jobs/leases, FFmpeg, budgets, approvals and publishing reconciliation remain future work. Manual import is implemented in P0.6; rendering remains future work. Productions stay separate from platform publications. Hosting and exact queue implementation are unselected. Stop at P0.6; FFmpeg rendering has not started.

## P0.5 Content Engine

`/content` provides local package editing/versions/exports, with `/economy` and Settings showing real local usage records. `packages/core/content.ts` owns brief/package/version/usage schemas, generic channel profiles, narration metrics and timing/coverage checks. Extraordinary Earth defaults are data, not provider-specific branches. Future scene prompts and stable production/version IDs prepare media/render/publishing adapters without implementing them.

Public `GET /api/openai/config` exposes non-secret readiness, allowlisted models and limits. Protected routes reuse local token/Host/Origin/Fetch Metadata checks: `POST /api/openai/verify`, `POST /api/content/quote`, `/api/content/generate`, `/api/content/productions`, `/api/content/productions/:id/save`, `/api/content/channels/:id/defaults`; `GET /api/content/workspace` returns authorized productions, profiles and local Economy records. Local draft/save/read needs no provider key. Quote is local computation; verification is explicit read-only model retrieval.

OpenAI calls the official Responses endpoint with strict JSON Schema, `store:false`, standard service tier, no tools/history and a bounded output ceiling. The default supported efficient text model is `gpt-6.1-terra` with reasoning disabled; custom models must support the requested parameters. Complete request bytes plus a conservative framing allowance bound input before dispatch. Responses are bounded to 2 MiB and sanitized; no SDK retries or automatic paid calls.

A separate private `CONTENT_DATA_DIR` holds production snapshots, profiles, request receipts and a persistent fingerprint key. An exclusive directory lock serializes mutations and budget reservations. Under the lock: validate/version-check → price/check UTC monthly budget → write durable UUID/fingerprint/reservation → one paid request → validate structure/timing/usage → append content version → atomically finalize receipt. Crash/unknown outcomes retain reservations and block duplicates. A stale crash lock fails closed until owner review. Model/token mismatches prevent further spending pending review. This remains a local single-owner store, not a durable job system.

Voice transfer saves the production first, carries complete narration and production/version/channel references in Pinia memory, then opens Voice Studio without provider calls. No splitting/truncation. The voice API validates origin references and retains them on audio metadata; older audio records with no origin still load. Default voice IDs are channel configuration, used only when available. Owner env files and existing voice assets are preserved.

Production files necessarily contain script/brief text. Usage receipts and logs do not. API/private responses remain no-store and outside the PWA cache. Actual billing/account balances are unavailable; Economy distinguishes reservations, provider token counts and conservative token-based cost estimates.

Vite development HTTP file access is restricted to web sources, shared browser schemas and dependencies; API sources, environment files and `.data` are excluded. Keep custom private data directories outside browser-source/dependency roots. This prevents development file serving from bypassing API authorization. Production preview serves built static files only.

## P0.6 Media Studio

`/studio/media` is a real scene workspace; `/studio` remains Voice Studio. `/library` now filters and previews private packages/audio/video/stills, separate from demo samples. Media/production/audio reads require the existing local token/Host/Origin/Fetch Metadata rules. Protected `/api/media/*` covers project open/save, binary import, explicit take attachment/review/inspection, authorized ranged file reads, Flow records/balance/defaults and manifest snapshots. Public `/api/media/config` reports non-secret limits, assisted availability and the disabled direct API boundary. No page-load provider calls.

The default Flow workflow is copy prompt → external owner generation/download → private import → select/review/approve → explicit scene readiness. A deterministic shared composer uses configurable channel defaults and scene data, never an extra OpenAI call. Manual activity never shows a fabricated generating state. Google direct generation/verification/polling are unsupported; no network client, operations, paid ledger or automatic retries exist. See [dated feasibility](GOOGLE_VIDEO.md) for retired Gemini Veo previews and migration uncertainties.

A separate `MEDIA_DATA_DIR` contains UUID-named binary files and one schema-validated atomic metadata index. Imports require authorization **before** accepting bytes, stream through SHA-256/size enforcement into a private exclusive temp file, inspect a strict signature whitelist, then rename and publish metadata under an exclusive directory lock. Size defaults 100 MiB/file, quota 2 GiB; hard configurable maxima 512 MiB/file and 100 GiB/store. Binaries/orphans count against quota. Limits: 1000 binary files, 2000 associations, 1000 project workspaces/manual usage entries and 8 MiB index. Manifest snapshots replace previous snapshots per production/version. Preview Blob memory on the browser is bounded by the configured file cap; server transfers stream and accept authorized single byte ranges. Original filenames are display metadata only; no caller-supplied disk paths or external URL imports.

`file-type` identifies actual container/image signatures; executable/SVG/unknown files are rejected. `image-size` inspects up to 2 MiB of image headers. Optional local `ffprobe` inspects video with a 15-second deadline, 64 KiB output bound and file-only protocol whitelist. Missing executable leaves metadata unavailable; malformed/timed-out inspection rejects. No rendering, transcoding, full image decoding, malware scan or AI visual inspection is claimed. MOV/codec playback is browser-dependent.

Assets attach to exact production/version/ordinal scene IDs with a source-scene hash. New versions start empty; explicit reattachment reuses binary bytes with a new association and unapproved review. Server validates scene selection, immutable identities, optimistic project revisions and saved narration origins. Structural warnings cover missing/unapproved/short/unknown/wrong-ratio media and missing narration. Review/inspection resets readiness; changing project revision invalidates its persisted manifest. Manifest creation rechecks selected file existence/size and narration file existence/size, version currency, timing and approvals. Images use planned holds, never fabricated durations. Known-video duration excludes unavailable metadata. Exports are owner-review snapshots: P0.7 must revalidate current production/version/revision/reviews/files before any render.

Crash recovery: stop all API processes, back up the **entire** private media directory, inspect `index.json`, temp/orphan files and `.write-lock`, restore consistent files/index, then remove only the reviewed stale lock. No automatic lock removal, orphan cleanup, delete UI or migration is performed. Keep content/audio ledgers and keys intact; media recovery never resets provider spending ledgers. One local owner/API process remains supported.
