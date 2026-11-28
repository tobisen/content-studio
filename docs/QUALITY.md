# Quality and release gates

Strict TS, lint, unit tests, integration tests with mocked providers, Playwright desktop/mobile smoke tests, production build and CI. Test secret isolation, invalid input, errors and retries. Later test RLS, idempotent publishing, budget caps and emergency stop. Media QC: format, resolution, duration, audio level, narration alignment, captions, visual artifacts, facts, originality, rights and platform disclosure. Failed mandatory checks block publication. Human review initially required. Report actual test commands/results; distinguish mock and live verification.

## P0.3 automated release gates

`pnpm check` runs ESLint with zero warnings, strict `tsc`/`vue-tsc` for every workspace and test configuration, Vitest, production builds and Playwright. Unit/API tests cover schema rejection, environment validation/redaction, loopback configuration, health and mock responses, absent write endpoints/CORS, provider errors/unknown usage, fetch validation, storage failure and Pinia state/recovery.

Playwright starts the production API and Vite preview with isolated ownership of ports 3001/4173. Desktop Chromium and Pixel 7 Chromium emulation exercise navigation for all product modules, demo labels, channel/theme persistence, deep links/404, provider status and failed API recovery. PWA checks validate manifest fields and PNG dimensions, registration/control, Chromium's desktop installability audit, offline app reload and absence of API responses in caches. Mobile drawer keyboard dismissal/focus return has a separate mobile-only test. Native iOS installation and physical-device behavior are not verified.

GitHub Actions runs the same gates on Node 22 with a frozen pnpm lockfile, installs Chromium and uploads traces/screenshots/report on failure. Test results actually observed are recorded in STATUS.md. No live external provider tests are part of foundation.
