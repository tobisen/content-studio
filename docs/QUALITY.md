# Quality and release gates

## Permanent MVP strategy (P0.5 onward)

Before delivery always run ESLint, strict TypeScript checking, production build and targeted tests for changed critical functionality. Favor working functionality, security, cost control and development speed. Never sacrifice critical safety/correctness for speed.

Prioritize integration boundaries, credentials, cost reservations/limits, data integrity, duplicates, business logic and publishing/automation safety. Reduce tests of visual components, basic navigation, simple forms, placeholders, demonstration data and temporary UI. Preserve useful tests; avoid redundant implementation-mirroring tests.

During development run affected tests. Do not repeatedly execute the entire suite. Full E2E/regression runs are for major milestones or significant regression risk, not an automatic PR requirement. `pnpm check`/regular CI run lint, types, `test:critical` and build. `pnpm check:full` and the manually dispatched **Full regression (manual)** workflow preserve the full unit/E2E gate. Add new critical suites to `test:critical` as milestones introduce them.

## Mock-only automation

Never perform paid calls in automated tests. Vitest blocks unexpected global fetches; provider tests inject mocked HTTP responses and isolated temporary storage. Playwright blanks both provider keys, disables generation and intercepts configured scenarios. Browser servers use 5301/5273, preserving the owner's running dev server. No fixture balance/audio/package is live-account evidence.

P0.5 critical coverage: strict Responses output, token/deadline/error handling, auth/secret isolation, current pricing, consent ceilings, durable reservations, monthly cap, unknown outcomes, duplicate/restart/concurrency behavior, content versions/conflicts/exports and production/audio associations. One focused browser flow verifies edit → save/reopen → JSON/Markdown → complete narration handoff with no paid audio and no silent truncation. Existing ElevenLabs safety tests run because its association boundary changed. Full visual/navigation regression is intentionally not required for P0.5.

## Content quality

AI facts are unverified. Generated plans must cover narration once, sequentially, with scene totals close to target and a reasonable estimated narration duration. Owner edits may retain warnings for review. Real narration pace varies by language/voice; verify actual audio/footage before render. Never loop footage to cover an excessive script. Later publishing gates must check facts, rights, format, captions, audio, originality and owner approval. No publishing is implemented here.

Record actual commands/results and manual verification gaps in STATUS.md, distinguishing owner reports, mocks and independently observed live results.
