# Content Studio

Private local production PWA. P0.5 adds **Content Engine**: a channel-scoped idea → structured package → editable versions → export → Voice Studio workflow. Extraordinary Earth is the initial channel. Overview metrics and sample productions remain explicitly fictional; saved packages, audio and usage records are separate real local data.

## Startup

Use Node **22.13+ (22.x recommended)** and pnpm **9.15.4**. `.nvmrc` selects Node 22. If using nvm, run `nvm install && nvm use`. Install pnpm through Corepack or `npm install --global pnpm@9.15.4`.

```sh
cd content-studio
git switch feature/p0.5-openai
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://127.0.0.1:5173/content** for Content Engine, `/studio` for Voice Studio, `/library` for saved assets and `/economy` for costs. The backend binds to `127.0.0.1:3001`; Vite proxies `/api`. Health: `curl http://127.0.0.1:3001/api/health`. Stop with Ctrl+C. Restart an existing dev process after changing server configuration rather than starting a second one.

The dashboard works with no keys. Local production editing/saving needs only `LOCAL_ACCESS_TOKEN`; paid providers are optional. Keep the owner's **existing** `apps/api/.env`, ElevenLabs settings, local token and `.data/` intact. Do not overwrite them from the example. For a fresh setup only:

```sh
cp -n .env.example apps/api/.env
chmod 600 apps/api/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the generated separate value as `LOCAL_ACCESS_TOKEN` in the ignored file. Enter only that local token in the UI. Never use a provider key as the local token, put keys in `VITE_*`, or share them through chat. Tokens stay in browser memory, not localStorage, cookies or URLs. Production content and narration are private local files; only preferences persist in browser storage.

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

## One minimal owner-approved live OpenAI smoke test

No paid OpenAI call was performed during implementation. Only when you approve the spend:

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
# Targeted P0.5 browser integrity/handoff flow (after pnpm build):
pnpm exec playwright install chromium
pnpm exec playwright test tests/e2e/content.spec.ts --project desktop
# Explicit full regression, only when warranted:
pnpm check:full
```

Regular delivery/CI runs ESLint, strict type checking, targeted critical mocked tests and production builds. It does not repeatedly run visual/navigation suites. Existing tests remain; GitHub Actions **Full regression (manual)** is dispatched on demand. Browser tests use isolated ports **5301/5273**, with provider keys blank and paid generation disabled; they leave the owner's dev server running. Failure artifacts are saved by the manual workflow. Never use paid APIs in tests. See [QUALITY.md](docs/QUALITY.md) and [STATUS.md](docs/STATUS.md) for actual evidence.

## Production PWA preview

Run `pnpm build`, then `pnpm --filter @content-studio/api start` and `pnpm --filter @content-studio/web preview` in separate terminals; open **http://127.0.0.1:4173**. Do not run a second API on an occupied port. Install through the browser menu (Safari: Share → Add to Home Screen). The worker precaches only static assets; authenticated production packages, balances, prompts and audio are never cached. No public deployment, Supabase, rendering or publishing is included.

## Workspace structure

`apps/web` is Vue/Vite/Pinia/Router/Tailwind/PWA; `apps/api` owns local authorization, providers and private filesystem stores; `apps/worker` remains inactive; `packages/core` holds shared schemas and content/export logic; `packages/integrations` holds the server-only ElevenLabs/OpenAI adapters and future-provider mocks.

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

Stop at P0.5. Google Flow/Veo integration has not begun.
