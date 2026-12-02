# Content Studio

Private local production PWA. P0.6 adds **Media Studio** for assisted Flow prompts, private imports, scene review and assembly manifests. P0.6.1 adds **Content Studio Companion**, a locally installed Chrome side panel for saved storyboards, prompt copying and private scene imports beside Flow. **Content Engine** provides a channel-scoped idea → structured package → editable versions → export → Voice Studio workflow. Extraordinary Earth is the initial channel. Overview metrics and sample productions remain explicitly fictional; saved packages, audio and usage records are separate real local data.

## Startup

Use Node **22.13+ (22.x recommended)** and pnpm **9.15.4**. `.nvmrc` selects Node 22. If using nvm, run `nvm install && nvm use`. Install pnpm through Corepack or `npm install --global pnpm@9.15.4`.

```sh
cd content-studio
git switch feature/p0.6.3-flow-prompt-integration
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://127.0.0.1:5173/content** for Content Engine, `/studio/media` for Media Studio, `/studio` for Voice Studio, `/library` for saved assets and `/economy` for costs. The backend binds to `127.0.0.1:3001`; Vite proxies `/api`. Health: `curl http://127.0.0.1:3001/api/health`. Stop with Ctrl+C. Restart an existing dev process after changing server configuration rather than starting a second one.

The dashboard works with no keys. Local production editing/saving needs only `LOCAL_ACCESS_TOKEN`; paid providers are optional. Keep the owner's **existing** `apps/api/.env`, ElevenLabs settings, local token and `.data/` intact. Do not overwrite them from the example. For a fresh setup only:

```sh
cp -n .env.example apps/api/.env
chmod 600 apps/api/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the generated separate value as `LOCAL_ACCESS_TOKEN` in the ignored file. Enter only that local token in the UI. Never use a provider key as the local token, put keys in `VITE_*`, or share them through chat. Tokens stay in browser memory, not localStorage, cookies or URLs. Production content and narration are private local files; only preferences persist in browser storage.

## Media Studio — Google Flow assisted (default)

No Google key or extra subscription is required. Reuse your existing local token and Flow account. Preserve `apps/api/.env`, `.data/content`, `.data/voice` and all ledgers/assets. Add only missing settings if you want different defaults:

```dotenv
MEDIA_DATA_DIR=.data/media
MEDIA_MAX_FILE_BYTES=104857600
MEDIA_STORAGE_MAX_BYTES=2147483648
MEDIA_FFPROBE_PATH=ffprobe
GOOGLE_VIDEO_ENABLE_GENERATION=false
```

1. Start/restart `pnpm dev`, open **http://127.0.0.1:5173/studio/media**, and unlock with your existing **local** token. Open a saved production and version. A manual Content Engine package works without any provider key.
2. Select a scene, edit its Flow-ready prompt, or expand the deterministic composer. Copy video/image prompts individually or all production prompts. Channel media defaults are configurable; composing never calls OpenAI.
3. Open Flow in a new tab. Select the actual model, duration, aspect ratio and output count there. Manually generate/download with your existing subscription. Flow is outside Content Studio's control; verify its displayed cost. To test P0.6 without spending, import an existing clip or still instead.
4. Select or drag/drop MP4, WebM, MOV, JPEG, PNG or WebP. The import saves current prompts and records a prompt snapshot. Select/preview/compare takes, enter review notes, approve/reject, then mark each structurally valid scene ready and save. Review actions also save current workspace edits.
5. Open Library to filter channel/production/type/footage review; preview and download real assets. Demo examples remain separate. Older narration assets remain available without a production association.
6. Choose saved narration audio from the same production/version, resolution and source-audio handling. **Save & build assembly manifest**, inspect warnings/JSON, then export. This persists a snapshot, not a rendered film. Missing/short/unapproved/wrong-ratio/unknown footage or narration keeps assembly unready. No automatic looping occurs.

For video inspection install `ffprobe` separately if absent (commonly included with a local FFmpeg installation), or set `MEDIA_FFPROBE_PATH` to its executable. P0.6 invokes **inspection only**, never FFmpeg rendering/transcoding. The inspector has a 15-second timeout, bounded output and file-only protocols. Without ffprobe, supported video signatures can be imported and manually previewed, but duration/resolution/codec remain unverified and assembly readiness is blocked. Install it and click **Inspect metadata**, then review again. Image metadata comes from bounded header inspection, not full decoding or AI inspection. MOV/codec playback varies by browser/platform. Stills use planned hold duration in the future renderer.

Changing a storyboard requires a new Content Engine version. New version workspaces have no selected/approved media. **Attach an existing take** explicitly reuses bytes and creates an association requiring a fresh review. Old-version manifests are not current. Exported manifests are snapshots: the P0.7 consumer must revalidate versions, revisions, reviews, files and warnings immediately before rendering.

Private media is stored under `apps/api/.data/media` by default: `files/<uuid>.bin`, atomic `index.json`, and `.write-lock`. Default quota **2 GiB**, maximum file **100 MiB**; configurable bounds are 1 KiB–512 MiB/file and 1 MiB–100 GiB/store. Keep this directory separate from content/audio and outside frontend/dependency roots. Upload/download are authorized and stream on the server; browser preview uses a bounded-by-file-limit Blob in memory. There is no delete/cleanup UI. Duplicate bytes are rejected with an existing ID; explicit attachment reuses stored bytes. See [architecture](docs/ARCHITECTURE.md) for limits and recovery.

Economy/Settings show manually entered Flow activity/balance snapshots and dated non-Ultra credit estimates, separate from API USD. Enter the number of actual generated outputs; a Flow request can produce multiple charged videos. Confirmed values replace estimates in summaries, not add to them. No live Flow balance or actual bill is invented.

**Direct API mode is unavailable and disabled** under P0.6's documented fallback: Gemini Veo previews retired October 22, 2026. The supported replacement/Cloud migration needs a separate reliable cost/operation implementation. `GOOGLE_API_KEY` may be configured server-side for future work but is unused and never verifies or enables generation. Keep `GOOGLE_VIDEO_ENABLE_GENERATION=false`; setting `true` deliberately fails startup. No new paid subscription is needed. [Dated feasibility, capabilities, pricing and sources](docs/GOOGLE_VIDEO.md).

Do not repeat paid OpenAI or ElevenLabs smoke tests for P0.6.

## Chrome Flow Companion — P0.6.3

Build with `pnpm build`. In desktop Chrome 116+, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select **`apps/extension/dist`**. Pin and click **Content Studio Companion** to open the side panel. Add only `COMPANION_EXTENSION_ID=<the ID shown in Chrome/panel>` to the existing ignored `apps/api/.env`, then restart the existing API. Preserve all other configuration and data; do not change `LOCAL_ALLOWED_ORIGINS`. Backend is fixed to `http://127.0.0.1:3001`; Media Studio links use port 5173.

Enter the existing **local access token** once and click **Pair local workspace**. The panel uses a separate, restricted 30-minute memory-only credential. Select production/version/scene, edit/save/copy prompts, open Flow normally in the same Chrome profile and paste manually. Owner controls model/settings/generation/credits there. Explicit contenteditable prompt insertion is implemented with protected replacement and bounded read-back; the owner confirms visible insertion, while corrected verification still awaits owner checks. Live progress and automatic output detection remain unavailable; clipboard/manual import remain functional. No Google session or credentials are collected.

Download an existing Flow take normally, choose its local file in the panel and import into the explicitly shown scene/version. Existing size/storage/signature/duplicate checks apply; prompt snapshots and source are retained, and every new take awaits review. Open the corresponding scene in Media Studio, unlock separately, preview/select/review, then refresh panel progress. No automatic approval or generation. **Disconnect** clears panel credentials/private data and attempts server revocation; close/reload clears locally. No paid test is required.

P0.6.2 adds **Copy & prepare scene**, a guided queue with remaining scenes/next action/requested settings, existing owner-entered credits and explicitly labelled estimates, and **Refresh & prepare next unfinished**. A clean panel refreshes local progress when focus returns. Drop one local downloaded file into the scene target to import without opening a file chooser; links/multiple files are rejected. Existing source/snapshot/version/duplicate/metadata/quota/review protections remain intact. Preparing saves only the existing `awaiting-generation` local stage; it never submits to Flow or claims observed generation.

For owner-assisted inspection, open the authenticated Flow project, invoke the Companion toolbar icon there, expand **Inspect Flow interface safely**, and click **Inspect visible Flow controls**. Version 2 recognizes common Swedish/English labels, includes unknown interactive types and accessible open-shadow/same-origin-frame controls, prioritizes editors over video samples and reports unmatched/exclusion/limit counts. It exports only sanitized structure, never prompt/account values, HTML, URLs or credentials.

P0.6.3 implements **Insert prompt into Flow** and combined **Prepare & insert scene** for exactly one visible editor matching the owner-discovered contenteditable structure. Recognition reuses the diagnostic's Swedish/English logic; normalized `Prompt` is not assumed to be the literal aria-label. Existing different text requires an explicit, expiring replacement confirmation. Multiline text is inserted with standard Range/input events, checked immediately and after blur/render updates. **Verify prompt after UI changes** performs read-only comparison and never reinserts missing text. The panel names the production/scene, result, verification and next manual action. No submission/Generate action occurs. After import, optional default-on local preparation advances to another eligible scene without auto-insertion or approval; turn it off to stay for another take.

Owner confirms authenticated access, DOM inspection, v2 export and prompt discovery. **The interactive picker remains unavailable in live Flow**; only offline/native fixtures passed. It is not required for insertion. The live report reached structure/control limits at 1,000 nodes; the prompt-only check independently refuses ambiguity/limits. [Terms review, exact editor/event contract, workflow boundaries and no-spend live smoke](docs/FLOW_PROMPT_INTEGRATION.md). Owner now confirms 1 eligible editor/0 other/2 candidates and visible insertion; corrected verification/persistence still needs the owner check; no fixture is claimed as live success.

Verification distinguishes exact matches, proven representation differences and actual content/format loss. It checks logical DOM structure plus rendered text; it never trusts textContent alone or broadly trims/collapses whitespace. Explicit BR insertion preserves lines when Flow removes whitespace styles. Expand **Sanitized prompt verification details** for counts/categories/structure only; explicit JSON export contains no prompt contents. Start with **Verify prompt after UI changes** on the text already inserted in Flow. No retry or generation occurs.

Permissions: `sidePanel`, `activeTab`, `clipboardWrite`, **`scripting` for explicit diagnostics/insertion/read-back** and loopback host access. The **0.6.2.1** access fix retained in **0.6.3** corrects the native toolbar-to-panel activeTab grant by using normal `action.onClicked`; no `tabs` permission is added. **Grant Flow access** explicitly asks Chrome for optional `https://flow.google.com/*` access when a fresh toolbar grant is absent. Chrome requires the owner's Allow/Cancel choice. Saved Flow access persists until revoked; it is separate from local pairing's 30-minute expiry. No broad hosts, registered background content scripts, download monitoring, storage or cookies.

For **0.6.3.1**, build/reload the existing extension, close the old panel and reopen through the toolbar on authenticated Flow. Keep directory/ID and existing grants; no env/API/data changes or restart. [Reload and read-only verification instructions](docs/FLOW_PROMPT_INTEGRATION.md#owner-reload-and-verification-of-the-already-inserted-prompt). `pnpm test:extension` uses offline fixtures/isolated backends, including actual native toolbar/side-panel insertion and protected replacement. No spending or P0.7 rendering.

## OpenAI setup and model selection

Append these values to **`apps/api/.env` locally**, preserving all existing entries:

```dotenv
OPENAI_API_KEY=your_key_set_only_in_this_local_file
OPENAI_ENABLE_GENERATION=false
OPENAI_MODELS=gpt-6.1-terra
OPENAI_MAX_INPUT_TOKENS=16000
OPENAI_MAX_OUTPUT_TOKENS=6000
OPENAI_MAX_REQUEST_USD=0.10
OPENAI_MONTHLY_BUDGET_USD=1.00
OPENAI_TIMEOUT_MS=90000
CONTENT_DATA_DIR=.data/content
```

Use a separate OpenAI API key with model/Responses permissions and API billing access. ChatGPT Plus does **not establish** that API credits are available; no account balance is assumed or displayed. Restart the API, unlock Content Engine with the existing local token, select a model and click **Verify OpenAI connection**. This uses read-only model retrieval, not a paid generation, and does not prove generation permission or billing access.

`OPENAI_MODELS` is a comma-separated allowlist. The default `gpt-6.1-terra` supports Responses structured output and efficient natural writing. Current official pricing is documented in [COSTS.md](docs/COSTS.md). For another model configure `OPENAI_PRICING_JSON` with **every selected model's** rates, source and date; a supplied map replaces the defaults:

```dotenv
OPENAI_PRICING_JSON={"gpt-6.1-terra":{"inputUsdPerMillion":1,"outputUsdPerMillion":5,"inputReservationMultiplier":2.5,"source":"https://developers.openai.com/api/docs/models/gpt-6.1-terra","date":"2026-11-29"}}
```

Prices must be positive, documented at an official OpenAI HTTPS source and no more than 90 days old. Missing/stale pricing blocks spending. Custom models must support the Responses API and strict JSON Schema; prefer a model ID that matches the returned model identifier. No capability or price is inferred from a name. Rates are operator-maintained, not a live billing quote.

## Working with productions

Enter an idea and use **Create manual draft**, or (when explicitly enabled) **Review AI generation**. Channel defaults provide English, cinematic nature documentary tone for Extraordinary Earth, 45 seconds, Shorts/Reels, 9:16 and responsible hooks/storytelling/visual planning. Change language, platform, duration, tone/style/instructions and save them as channel defaults. Optional default voice IDs are stored per channel and used only if available.

Generated packages include concept, narration, scene-by-scene prompts/timing, both platform metadata sets and factual/quality review notes. Facts are **not independently verified**. Narration metrics are derived locally at an approximate 140 words/minute; timing/coverage checks reject invalid generated plans without a paid retry. Owner edits can be saved with warnings. Never repeat footage just to cover an excessive script.

Save appends immutable content versions. Reopen a production or older content version, edit, save a new version and mark draft/in review/owner-ready. Brief/status are current production metadata; content versions preserve past packages. JSON includes saved history and a separately labelled editor draft; Markdown is a readable complete editor package. Copy buttons operate per section. Limits: 50 versions per production, 2 MiB per stored document, 1000 records per category and a conservative 100 MiB store cap. There is no archive/delete UI yet.

**Save & send narration to Voice Studio** saves the current version and transfers the complete editable script plus production/version/channel references in memory. It does not verify ElevenLabs or generate audio automatically. Long narration is never truncated or split into paid calls: edit it explicitly or deliberately adjust the TTS limit. Generated audio keeps its originating production/version reference and appears in Library when saved.

## Historical P0.5 OpenAI smoke instructions (do not repeat for P0.6)

The owner already verified real generation after P0.5 review. Implementation automation did not make paid calls. These instructions are retained for future owner-directed diagnostics, not P0.6 validation:

1. Complete read-only verification with `OPENAI_ENABLE_GENERATION=false`.
2. Set `OPENAI_ENABLE_GENERATION=true` locally, keep a small monthly/per-request cap, restart the API and reload the browser. The default ceiling reserves **USD 0.07**, not a billing quote.
3. Unlock Content Engine, enter one short nature topic, select a 15-second target and the configured model. Click **Review AI generation**, inspect model/token/cost ceilings, then **Confirm & generate package** exactly once.
4. Inspect factual warnings, timing, local save/reopen and JSON/Markdown exports. Compare token usage with Economy; actual billing remains unavailable. A refusal, timeout, malformed output or failed local write may still cost money and must not be resent blindly.
5. Optionally transfer the narration to Voice Studio to inspect the handoff. **Do not generate paid ElevenLabs audio again for P0.5.**
6. Set `OPENAI_ENABLE_GENERATION=false` and restart the API afterwards.

## Spending controls and local recovery

One OpenAI operation runs at a time, with no queue or automatic retries. Input uses a conservative complete-payload UTF-8 byte bound plus framing allowance; output is capped through `max_output_tokens`, including reasoning. A durable USD reservation is written before dispatch using the entire configured input/output limits. Default input pricing includes a 2.5× allowance for possible cache writes; receipts use the same conservative ceiling. Provider token counts, token-based USD estimates, reservations and actual billing (`unavailable`) are kept distinct. No tools or external research calls are enabled.

The monthly budget is UTC-calendar based across this local content directory, including all channels. Unknown outcomes and absent usage retain the full reservation. A UUID and keyed fingerprint block repeats across restarts. Identical brief/model/production combinations remain blocked; no retry override is offered. Model/token-limit breaches block further generation in the current budget period pending owner review. Do not reset the ledger to bypass a reservation.

`CONTENT_DATA_DIR` is private and separate from `VOICE_DATA_DIR`. Keep custom private paths outside `apps/web`, `packages/core` and `node_modules`; development HTTP file access is restricted and `.env`/`.data` are denied. A directory lock serializes writes and paid budget reservations across local processes. A crashed process leaves a stale `.write-lock` intentionally: stop the API, back up the **entire** content directory, inspect request records and provider usage, reconcile outcomes/budget, then remove only the stale lock once reviewed. Preserve request records and `.fingerprint-key`. No automatic stale-lock recovery is attempted. Local monthly controls do not replace provider-side project/key quotas or real billing review.

## Validation policy

```sh
pnpm check
# Focused P0.6 private import/review/manifest flow (after pnpm build):
pnpm exec playwright install chromium
pnpm exec playwright test tests/e2e/media.spec.ts --project desktop
# Explicit full regression, only when warranted:
pnpm check:full
```

Regular delivery/CI runs ESLint, strict type checking, targeted critical mocked tests and production builds. It does not repeatedly run visual/navigation suites. Existing tests remain; GitHub Actions **Full regression (manual)** is dispatched on demand. Browser tests use isolated ports **5301/5273** and temporary private storage with a fixture local token, with provider keys blank and paid generation disabled; they leave the owner's dev server running. Failure artifacts are saved by the manual workflow. Never use paid APIs in tests. See [QUALITY.md](docs/QUALITY.md) and [STATUS.md](docs/STATUS.md) for actual evidence.

## Production PWA preview

Run `pnpm build`, then `pnpm --filter @content-studio/api start` and `pnpm --filter @content-studio/web preview` in separate terminals; open **http://127.0.0.1:4173**. Do not run a second API on an occupied port. Install through the browser menu (Safari: Share → Add to Home Screen). The worker precaches only static assets; authenticated production packages, balances, prompts and audio are never cached. No public deployment, Supabase, rendering or publishing is included.

## Workspace structure

`apps/web` is Vue/Vite/Pinia/Router/Tailwind/PWA; `apps/extension` is the Vue/Vite Manifest V3 Chrome side panel; `apps/api` owns local authorization, providers and private filesystem stores; `apps/worker` remains inactive; `packages/core` holds shared schemas and content/export logic; `packages/integrations` holds the server-only ElevenLabs/OpenAI adapters and future-provider mocks.

## ElevenLabs local configuration

1. Keep the existing ElevenLabs API key out of chat and source control. Create the local env file without overwriting an existing one:

   ```sh
   cp -n .env.example apps/api/.env
   chmod 600 apps/api/.env
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

2. Edit **`apps/api/.env` locally**. Paste the existing provider key into `ELEVENLABS_API_KEY`. Paste the generated random value into **a different** `LOCAL_ACCESS_TOKEN`. Do not put either value in a `VITE_*` variable. Initially keep:

   ```dotenv
   ELEVENLABS_ENABLE_GENERATION=false
   TTS_MAX_CHARACTERS=500
   ```

3. Restart `pnpm dev` and open **http://127.0.0.1:5173/studio**. Enter only the **local access token** in Voice Studio (never the ElevenLabs key). Click **Unlock & load voices**. This performs read-only connection/voice/model/subscription requests. Permissions are independent: unavailable credit data does not hide accessible voices. Synthesis permission cannot be verified without an explicitly approved generation. Settings reflects the last verification state; loading the app does not verify or generate automatically.

The local token remains only in application memory. Refreshing the page or choosing **Lock studio** clears authorization; unlock again to access history/audio. The API key stays exclusively in the server configuration and upstream `xi-api-key` header.

| Server variable                    | Default / bounds                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| `ELEVENLABS_API_KEY`               | Empty; optional until the owner configures it locally                                              |
| `LOCAL_ACCESS_TOKEN`               | Empty; separate 32–256 character token required for every protected voice operation                |
| `ELEVENLABS_ENABLE_GENERATION`     | `false`; only literal `true` enables generation, requiring both secrets                            |
| `TTS_MAX_CHARACTERS`               | `500`, configurable from 1 to 5000; model limits may be lower                                      |
| `ELEVENLABS_READ_TIMEOUT_MS`       | `10000`, 100–30000 ms per read                                                                     |
| `ELEVENLABS_GENERATION_TIMEOUT_MS` | `60000`, 100–120000 ms per paid request                                                            |
| `ELEVENLABS_MAX_CONCURRENT`        | `2`, 1–4 provider requests; generation itself remains limited to one at a time                     |
| `VOICE_DATA_DIR`                   | `.data/voice` relative to `apps/api`; keep it in an ignored/private directory                      |
| `VOICE_STORAGE_MAX_BYTES`          | `104857600` (100 MiB), 10 MiB–1 GiB; reserve 10 MiB of headroom before generation                  |
| `LOCAL_ALLOWED_ORIGINS`            | Loopback HTTP origins on 5173/4173 for `127.0.0.1` and `localhost`; comma-separated, loopback only |

Use a key allowed to list voices and models, read subscription data if desired, and perform Text to Speech for generation. Restricted/expired keys or IP restrictions are reported safely. A provider account's plan does not guarantee all voices, models or endpoints are available. Configure a small provider-side key credit quota as an additional spending bound if the account supports it.

## P0.4 owner verification

On 2026-11-29 the owner confirmed local startup, token authorization, ElevenLabs connection and voice/model retrieval; real audio generation appears to work. Download, persistence and exact credit consumption remain independently unverified. The owner accepts this scope and approved P0.4. **Do not repeat paid ElevenLabs generation for P0.5.**

## Usage, local storage and duplicate protection

Estimates use returned model credit multipliers only for known standard-rate (premade) voices. Missing rates or possible custom pricing show **Unavailable**. Estimates exclude currency conversion, subscription allocation, taxes, overages, text normalization differences and account-specific terms. The optional response header `character-cost` is recorded separately as **provider-reported character cost**; it is not inferred from text length. Subscription `character_count`/`character_limit` fields provide a timestamped account credit snapshot, not a per-key budget or currency cost.

The server records UUID, channel, voice/model, character count, timestamp, status, estimate, optional reported usage, measured MP3 duration, byte size and saved state. It never logs or stores script text, provider keys, local tokens or raw sensitive provider errors. The script/audio are still sent to ElevenLabs and may be retained by the provider under your account settings; no enterprise zero-retention claim is made.

Audio is persisted immediately for recovery; **Save to local library** marks it as a saved asset. Downloads export the same MP3 through an authorized fetch and a temporary Blob URL, with no token in the URL. History shows the most recent 100 records per channel. Storage stops accepting new generations at 1000 attempt records or the configured quota. There is no deletion/archiving UI yet. Stop the API before manually backing up/archiving the entire data directory; retain its fingerprint key and ledger to preserve duplicate protection.

A UUID request key and persistent HMAC fingerprint are reserved before any paid call. Successful repeats of the same UUID return the existing record; changed input under that UUID and identical content under a new UUID are blocked. Timeouts, connection errors and interrupted attempts may have been billed and remain blocked across restarts. There is no automatic paid retry or resend. Failed identical attempts are also conservatively blocked; inspect provider usage before making a deliberate new take with changed input. Do not delete the ledger to bypass an uncertain request.

This is a single-user, single-API-process local tool. The token, exact Host/Origin checks, Fetch Metadata and loopback binding protect local paid operations; they do not replace future multi-user authentication/authorization. No public deployment is supported.

## Project source of truth

See [AGENTS.md](AGENTS.md), [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Data model](docs/DATA_MODEL.md), [Roadmap](docs/BACKLOG.md), [Integrations](docs/INTEGRATIONS.md), [Decisions](docs/DECISIONS.md), [Costs](docs/COSTS.md), [Quality](docs/QUALITY.md) and [Status](docs/STATUS.md).

Stop at P0.6.3. P0.7 FFmpeg rendering has not begun.
