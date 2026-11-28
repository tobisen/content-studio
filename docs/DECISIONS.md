# Decisions

Accepted working baseline: private repository, PWA, Vue/Vite/TypeScript, first channel Extraordinary Earth, staged development, separate production/publication, human approval before live publishing. Proposed defaults: pnpm monorepo, English UI, dark/light themes, Node worker, Supabase later, FFmpeg, provider adapters. Defer hosting, paid APIs, exact queue implementation and database migrations until relevant milestones. No assumption that Flow credits transfer to API. Review decisions with owner before costly or irreversible changes.

## P0.3 decisions — 2026-11-28

- Adopt pnpm workspaces and Node 22 as the development/CI baseline. Current backend dependencies require Node 22; strict engine checking catches incompatible local installs.
- Use Fastify for a small read-only Node API, tsx for development and tsup to bundle shared TypeScript packages into production ESM. No extra runtime infrastructure.
- Share Zod contracts across frontend, API and providers, and validate both outgoing API payloads and incoming frontend responses.
- Use same-origin `/api` proxies in development/preview, with no CORS and loopback-only binding. Remote exposure waits for authentication and authorization.
- Use Tailwind 4 with CSS design tokens for consistent light/dark themes, a desktop sidebar and accessible mobile drawer. UI language is English. Keep theme/channel selection local and recover gracefully if storage is unavailable.
- Ship Extraordinary Earth plus an explicitly labelled demo workspace so channel switching can be exercised without pretending to have linked real accounts.
- Providers expose capability/status/usage and typed errors. Foundation adapters only report not configured; there is no network generation. A future speech interface is a contract, not ElevenLabs integration.
- PWA precaches static app assets and demo content only; exclude API navigation fallbacks and runtime caching. Prompt for app updates rather than force a reload.
- Future modules have navigable, honest availability states. Library and Studio include read-only samples/workflow context; no placeholder action suggests media generation or publishing works.
