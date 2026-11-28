# Status — 2026-11-28

## P0.3 Foundation — implemented, awaiting review

Feature branch: `feature/p0.3-foundation`, created from latest `main` at `a565ab8`. The application runs locally; no hosting, database or external integration has been provisioned.

Implemented:

- pnpm monorepo with Vue 3/Vite, strict TypeScript, Pinia, Router and Tailwind 4.
- Responsive desktop/mobile shell, English UI, professional light/dark themes, accessible mobile navigation and browser-local theme/channel persistence.
- Extraordinary Earth as initial channel; explicitly labelled sample workspace exercises channel switching.
- Navigation to all nine PRODUCT.md modules. Working Overview and Settings; other modules state availability and milestone, with read-only Library samples and Studio workflow context.
- Fictional metrics, production queue, sample-period chart and illustrative USD costs, clearly labelled as demonstration data.
- Node/Fastify health, channels and mock provider status endpoints, frontend validation/connectivity, loading/error states and retry.
- Validated server environment, loopback-only bind configuration, no-store API responses, ignored `.env` files and credential-free examples.
- Provider capability/status/usage/error interfaces, seven mock status adapters and inactive worker contracts. No live provider calls.
- Production PWA manifest, 192/512px PNG and maskable icons, service worker, offline app shell and update/install UX. API paths/responses excluded from caching.
- GitHub Actions validation with frozen lockfile, Chromium tests and failure artifacts.

## Observed validation

Executed locally on macOS with Node **22.23.5**, pnpm **9.15.4** and Playwright Chromium. A temporary Node 22 toolchain was used because the host default was Node 20; system Node was not changed.

| Check                                      | Actual result                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile --offline` | Passed after initial registry installation; lockfile up to date                                                          |
| `pnpm check`                               | Passed end to end on final application sources                                                                           |
| ESLint (`pnpm lint`)                       | Passed, zero warnings                                                                                                    |
| Strict type checking (`pnpm typecheck`)    | Passed for all five packages plus test/tool configuration                                                                |
| Vitest (`pnpm test`)                       | 7 files, **25 tests passed**                                                                                             |
| Production build (`pnpm build`)            | All five workspace packages passed; Vue static app/PWA and Node ESM API generated                                        |
| Playwright (`pnpm test:e2e`)               | **13 passed, 1 intentional skip**: desktop copy of the mobile-only drawer test                                           |
| Chromium PWA installability                | Desktop CDP audit returned no installability errors; manifest and actual PNG dimensions passed                           |
| Offline/cache behavior                     | Offline app reload passed on desktop and mobile; API unavailable/retry state passed; no `/api` responses found in caches |
| `pnpm dev`                                 | Both loopback servers started; browser connected through Vite proxy to the actual API                                    |
| Visual inspection                          | Desktop light/dark and 390px mobile layouts captured and inspected; mobile notice spacing refined                        |
| `pnpm audit --prod`                        | No known production dependency vulnerabilities reported                                                                  |
| `git diff --check`                         | Passed                                                                                                                   |

Initial validation exposed a missing explicit Workbox runtime dependency, a tsup CLI configuration issue and a mobile drawer remaining open when selecting the current route. All were fixed before the successful final gate. Upstream Zod comments produce two harmless Rollup annotation warnings; builds succeed. The browser harness prints inherited color-environment warnings; tests succeed. Hosted CI results are available in the pull request checks; local results above are directly observed.

## Remaining limitations and milestone boundary

- No authentication, authorization, Supabase, content database, editable productions, file import, render, schedule or publication. Keep the application local-only.
- Library/Studio examples are fictional and read-only. Other future module functionality remains planned, not implemented. Only theme/channel preferences persist.
- All providers remain not configured. No actual account entitlements, quotas, voice access, API costs, OAuth permissions, Flow credit reuse or external connectivity were verified.
- Worker package has contracts only; no durable queue, retry engine, leases or execution exists yet.
- Browser installation was verified through Chromium's audit and offline behavior; native installer acceptance, physical mobile devices and iOS/Safari were not tested. Mobile smoke coverage uses Pixel 7 Chromium emulation.
- Service worker/installability requires the production build. Development mode does not register a worker. No public deployment was performed.
- P0.1 API feasibility questions remain open. Google AI Pro is owner-confirmed and an ElevenLabs key was previously created, but neither was used here.

**Stop at P0.3. P0.4 ElevenLabs implementation has not begun.** Next action is owner review of this milestone's PR; do not merge or advance without review.
