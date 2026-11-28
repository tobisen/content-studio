# Content Studio

Private content production and analytics PWA. P0.4 adds a real, explicitly enabled ElevenLabs Voice Studio to the runnable local foundation with **Extraordinary Earth** as the initial channel. The English workspace includes all nine product modules, a fictional demo dashboard, channel selection, light/dark themes, settings, actual ElevenLabs connection state, and mock readiness for future integrations.

**All dashboard figures, costs, charts and productions are demonstration data.** The dashboard stays fictional. Voice Studio makes real provider calls only after explicit user actions; the app also works without any API key. Unimplemented module features are clearly marked with their planned milestone.

## Requirements

- Node.js **22.13+ in the 22.x line** (recommended; `.nvmrc` selects 22), or Node 24+.
- pnpm **9.15.4**, pinned in `packageManager`.
- Chromium for the automated browser tests (installation command below).

If you use nvm: `nvm install && nvm use`. Install pnpm with `corepack enable && corepack prepare pnpm@9.15.4 --activate`, or `npm install --global pnpm@9.15.4` if your Node distribution does not include Corepack.

## Local development

```sh
git clone git@github.com:tobisen/content-studio.git
cd content-studio
# For this milestone's unmerged implementation:
git switch feature/p0.4-elevenlabs
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://127.0.0.1:5173**. Vite proxies `/api` to **http://127.0.0.1:3001**; the footer and Settings show backend connectivity. Both servers bind to loopback. Stop both with Ctrl+C.

No `.env` is required. To customize server logging or configuration:

```sh
cp .env.example apps/api/.env
```

The API loads `.env` from its working directory (`apps/api` when launched through pnpm). Supported values are documented in the example and validated before listening, with invalid values redacted. `API_HOST` only accepts `127.0.0.1` or `::1`; `API_PORT` accepts integers 1024–65535. Defaults are `127.0.0.1:3001`, `NODE_ENV=development`, `LOG_LEVEL=info`. If changing the host/port, also update the Vite development/preview proxies and Playwright readiness URL. Never put secrets in `VITE_*` variables. Environment files are ignored; examples contain no credentials.

Useful endpoints:

```sh
curl http://127.0.0.1:3001/api/health
curl http://127.0.0.1:3001/api/channels
curl http://127.0.0.1:3001/api/integrations
```

## Production build and local PWA installation

```sh
pnpm build
# Terminal 1
pnpm --filter @content-studio/api start
# Terminal 2
pnpm --filter @content-studio/web preview
```

Open **http://127.0.0.1:4173**. This is local preview, not public hosting. Use the browser's install icon/menu, or the **Install app** button when Chromium offers it. Safari on iOS uses **Share → Add to Home Screen**. The service worker is enabled for production builds only. An update prompt lets you choose when to reload.

The precached app shell, routes, icons and demo fixtures work offline after the first successful visit. API responses are never cached; offline mode reports the backend unavailable and offers retry. Browser installation prompts vary by platform. On a physical mobile device installation requires a future HTTPS environment; this milestone validates mobile Chromium emulation on loopback and does not deploy or expose the unauthenticated app.

## Validation

```sh
pnpm exec playwright install chromium
# Linux CI: pnpm exec playwright install --with-deps chromium
pnpm check
```

`pnpm check` runs ESLint, strict type checking, Vitest, all workspace production builds, and Playwright against the **built app and real local backend**. The smoke suite owns ports 3001 and 4173; stop preview servers before running it.

Individual commands: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`. `pnpm format` formats application/configuration sources. GitHub Actions runs the same checks and saves browser failure artifacts. [STATUS.md](docs/STATUS.md) records actual results and limitations.

## Workspace structure

| Package                 | Responsibility                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `apps/web`              | Vue 3, Vite, strict TypeScript, Pinia, Router, Tailwind 4 and PWA                          |
| `apps/api`              | Fastify on Node 22; validated environment, protected local voice API and filesystem assets |
| `apps/worker`           | Future job envelope/handler contracts; no running queue or jobs                            |
| `packages/core`         | Shared Zod schemas, channels, product modules and voice contracts                          |
| `packages/integrations` | Real ElevenLabs adapter, typed errors and future-provider mocks                            |

Theme/channel preferences are browser-local. Generated audio and non-script metadata persist on the API computer in the ignored data directory. Voice Studio uses separate local token authorization; workspace user authentication, Supabase, rendering, scheduling, publishing and public deployment remain deferred. Other providers are mocks. OpenAI integration has not started.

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

## Owner-only short live smoke test (not run by this implementation)

Only perform this when you explicitly approve the credit spend:

1. Complete read-only verification with generation still disabled. Check your actual account/key permissions and provider balance.
2. Set `ELEVENLABS_ENABLE_GENERATION=true` locally and optionally `TTS_MAX_CHARACTERS=100`; restart the API and reload the browser.
3. Unlock Voice Studio again. Select an available standard-rate voice and a TTS model. Enter **`Hello from Extraordinary Earth.`** (31 characters).
4. Click **Review generation**, inspect the voice/model/character count/estimate, then click **Confirm & generate** exactly once. An unavailable estimate is not a promise of a free request.
5. Play the MP3, verify its measured duration, **Download MP3**, and **Save to local library**. The saved asset appears in Library. Check generation history and actual provider usage; the subscription snapshot may lag.
6. Set `ELEVENLABS_ENABLE_GENERATION=false` and restore the desired character limit; restart the API. Keep generated files and the ledger private.

No live verification or paid generation was performed during implementation. Automated tests substitute provider responses and original silence MP3 fixtures; their balances/audio are not account evidence.

## Usage, local storage and duplicate protection

Estimates use returned model credit multipliers only for known standard-rate (premade) voices. Missing rates or possible custom pricing show **Unavailable**. Estimates exclude currency conversion, subscription allocation, taxes, overages, text normalization differences and account-specific terms. The optional response header `character-cost` is recorded separately as **provider-reported character cost**; it is not inferred from text length. Subscription `character_count`/`character_limit` fields provide a timestamped account credit snapshot, not a per-key budget or currency cost.

The server records UUID, channel, voice/model, character count, timestamp, status, estimate, optional reported usage, measured MP3 duration, byte size and saved state. It never logs or stores script text, provider keys, local tokens or raw sensitive provider errors. The script/audio are still sent to ElevenLabs and may be retained by the provider under your account settings; no enterprise zero-retention claim is made.

Audio is persisted immediately for recovery; **Save to local library** marks it as a saved asset. Downloads export the same MP3 through an authorized fetch and a temporary Blob URL, with no token in the URL. History shows the most recent 100 records per channel. Storage stops accepting new generations at 1000 attempt records or the configured quota. There is no deletion/archiving UI yet. Stop the API before manually backing up/archiving the entire data directory; retain its fingerprint key and ledger to preserve duplicate protection.

A UUID request key and persistent HMAC fingerprint are reserved before any paid call. Successful repeats of the same UUID return the existing record; changed input under that UUID and identical content under a new UUID are blocked. Timeouts, connection errors and interrupted attempts may have been billed and remain blocked across restarts. There is no automatic paid retry or resend. Failed identical attempts are also conservatively blocked; inspect provider usage before making a deliberate new take with changed input. Do not delete the ledger to bypass an uncertain request.

This is a single-user, single-API-process local tool. The token, exact Host/Origin checks, Fetch Metadata and loopback binding protect local paid operations; they do not replace future multi-user authentication/authorization. No public deployment is supported.

## Project source of truth

- [Product](docs/PRODUCT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data model](docs/DATA_MODEL.md)
- [Roadmap](docs/BACKLOG.md)
- [Integrations](docs/INTEGRATIONS.md)
- [Decisions](docs/DECISIONS.md)
- [Costs](docs/COSTS.md)
- [Quality](docs/QUALITY.md)
- [Status](docs/STATUS.md)
- [Development instructions](AGENTS.md)
