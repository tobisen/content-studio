# Quality and release gates

Strict TS, lint, unit tests, integration tests with mocked providers, Playwright desktop/mobile smoke tests, production build and CI. Test secret isolation, invalid input, errors and retries. Later test RLS, idempotent publishing, budget caps and emergency stop. Media QC: format, resolution, duration, audio level, narration alignment, captions, visual artifacts, facts, originality, rights and platform disclosure. Failed mandatory checks block publication. Human review initially required. Report actual test commands/results; distinguish mock and live verification.

## P0.3 automated release gates

`pnpm check` runs ESLint with zero warnings, strict `tsc`/`vue-tsc` for every workspace and test configuration, Vitest, production builds and Playwright. Unit/API tests cover schema rejection, environment validation/redaction, loopback configuration, health and mock responses, absent write endpoints/CORS, provider errors/unknown usage, fetch validation, storage failure and Pinia state/recovery.

Playwright starts the production API and Vite preview with isolated ownership of ports 3001/4173. Desktop Chromium and Pixel 7 Chromium emulation exercise navigation for all product modules, demo labels, channel/theme persistence, deep links/404, provider status and failed API recovery. PWA checks validate manifest fields and PNG dimensions, registration/control, Chromium's desktop installability audit, offline app reload and absence of API responses in caches. Mobile drawer keyboard dismissal/focus return has a separate mobile-only test. Native iOS installation and physical-device behavior are not verified.

GitHub Actions runs the same gates on Node 22 with a frozen pnpm lockfile, installs Chromium and uploads traces/screenshots/report on failure. Test results actually observed are recorded in STATUS.md. No live external provider tests are part of foundation.

## P0.4 validation gates

Foundation checks remain enabled. New provider/API tests use injected fetch stubs, temporary private directories and an original 0.52-second silence MP3. A Vitest setup guard fails unexpected global fetch calls. Playwright explicitly blanks provider credentials and disables generation on its real production API; configured Voice Studio scenarios intercept local voice endpoints with fixtures. CI requires no secrets and cannot perform paid synthesis.

Coverage includes successful MP3 generation/duration/read/save/history; invalid input and unsupported settings; absent credentials and disabled generation; restricted subscription permission; authentication, quotas, rate limits and upstream failures; timeouts and uncertain outcomes; duplicate IDs/content and restart persistence; bounded concurrency; full local storage and post-paid disk failure; Host/Origin/Fetch Metadata/token authorization; redacted errors, API outputs, disk records and usage logs; and browser confirmation/cancel, playback/download, saved assets, usage availability and no automatic paid retry.

The original desktop/mobile navigation, themes, channels, backend recovery, PWA installability/offline tests remain. Native iOS and real-account ElevenLabs behavior are not claimed. Record only final observed results in STATUS.md. Passing mocks does not verify owner key entitlements or real billing.
