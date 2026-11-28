# Content Studio

Private content production and analytics PWA. P0.3 provides a runnable local foundation with **Extraordinary Earth** as the initial channel. The English workspace includes all nine product modules, a fictional demo dashboard, channel selection, light/dark themes, settings and mock integration readiness.

**All dashboard figures, costs, charts and productions are demonstration data.** This milestone makes no external provider calls and requires no API keys. Unimplemented module features are clearly marked with their planned milestone.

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
git switch feature/p0.3-foundation
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://127.0.0.1:5173**. Vite proxies `/api` to **http://127.0.0.1:3001**; the footer and Settings show backend connectivity. Both servers bind to loopback. Stop both with Ctrl+C.

No `.env` is required. To customize server logging or configuration:

```sh
cp .env.example apps/api/.env
```

The API loads `.env` from its working directory (`apps/api` when launched through pnpm). Supported values are documented in the example and validated before listening. `API_HOST` only accepts `127.0.0.1` or `::1`; `API_PORT` accepts integers 1024–65535. Defaults are `127.0.0.1:3001`, `NODE_ENV=development`, `LOG_LEVEL=info`. If changing the host/port, also update the Vite development/preview proxies and Playwright readiness URL. Never put secrets in `VITE_*` variables. Environment files are ignored; examples contain no credentials.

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

| Package                 | Responsibility                                                            |
| ----------------------- | ------------------------------------------------------------------------- |
| `apps/web`              | Vue 3, Vite, strict TypeScript, Pinia, Router, Tailwind 4 and PWA         |
| `apps/api`              | Fastify on Node 22; validated environment and read-only local endpoints   |
| `apps/worker`           | Future job envelope/handler contracts; no running queue or jobs           |
| `packages/core`         | Shared Zod schemas, channels and product module definitions               |
| `packages/integrations` | Provider interfaces, typed errors, unknown usage and mock status adapters |

Theme and channel preferences are browser-local. No content storage, authentication, authorization, Supabase, live providers, rendering, scheduling, paid usage or public deployment is included. Credentials are never collected by the UI. ElevenLabs implementation has **not** begun; its card is a generic mock status adapter.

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
