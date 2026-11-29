# Status — 2026-11-29

## P0.4 completion

PR #2 was verified unchanged at approved `ad38f1ec6b166fbe8da671869daadc4a3b1e286b`, with successful [CI 46198624968](https://github.com/tobisen/content-studio/actions/runs/46198624968). Merged with an expected-head guard as `5109dd088148489b768dcf09a6c81db5ce729d0b`; local main fast-forwarded and `feature/p0.5-openai` created from it.

Owner-reported live smoke evidence: local frontend/backend startup, token authorization, ElevenLabs connection, voice retrieval and model retrieval confirmed. Real audio generation **appears to work**. Download, persistence and exact credit consumption have **not** been independently verified. Owner accepts this scope and approved proceeding. No paid ElevenLabs generation was repeated for P0.5.

Existing local environment configuration and generated voice assets were preserved. No owner key was requested through chat or inspected. An already-running local API was left running; browser validation moved to isolated ports.

## P0.5 — implemented, awaiting review

- Real server-side OpenAI Responses adapter with strict JSON Schema/Zod validation, explicit read-only model verification, configured model allowlist and supported efficient default `gpt-6.1-terra`.
- Default-off paid generation, explicit local token/Host/Origin authorization and generation confirmation, request deadlines, input/output ceilings, one in-flight operation, no automatic paid retries.
- Dated configurable pricing, per-request USD cap, persistent UTC monthly budget/reservations, keyed UUID/content duplicate protection and fail-closed handling of unknown/model/token-limit outcomes. No invented API balances or actual billing costs.
- Content Engine at `/content`: idea/channel/platform/duration/language/tone/style/instructions with sensible configurable channel defaults; complete editable concept/narration/storyboard/prompts/platform metadata/factual-review package.
- Key-free manual drafts, local saves/reopening, immutable content version history, owner status, section copying and complete JSON/readable Markdown export. Unsaved editor snapshots are labelled separately from saved JSON history.
- Narration metrics derived locally; generated timing/coverage checked. AI factual claims are unverified. No looping footage to cover excessive narration.
- Explicit save-and-transfer to Voice Studio with full editable narration and production/version/channel references. No automatic TTS, silent truncation or paid splitting. Existing voice records remain backward compatible; resulting saved audio exposes its production origin in Library.
- Economy/Settings distinguish local reservations, conservative token-based estimates, provider-reported token counts, unavailable actual billing and existing demonstration data.
- Permanent pragmatic strategy in AGENTS/QUALITY: lightweight regular CI; full regression manually dispatched; useful existing tests preserved. No new database, worker runtime or future provider integration.

## Validation actually executed

Local: macOS, Node 22.23.5, pnpm 9.15.4. No dependencies were added. Full regression was deliberately **not** run during P0.5, following the owner-approved policy.

| Command/check               | Observed result                                                                                                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                | Passed: lint, types, critical mocked tests, production builds                                                                                                                                |
| `pnpm lint`                 | Passed, zero warnings                                                                                                                                                                        |
| `pnpm typecheck`            | Passed across all packages and test/tool configuration                                                                                                                                       |
| `pnpm test:critical`        | **105 tests passed in 6 critical suites**                                                                                                                                                    |
| `pnpm build`                | All workspace builds passed; web/PWA and production Node ESM API generated                                                                                                                   |
| Focused browser flow        | `pnpm exec playwright test tests/e2e/content.spec.ts --project desktop`: passed; create/mock-generation → edit → version/save/reopen → JSON/Markdown → full narration handoff, no paid audio |
| Development file boundaries | Isolated Vite server: backend source and synthetic private `.data` file returned HTTP 403; Content Engine mounted with zero browser errors. Synthetic file removed.                          |
| `git diff --check`          | Passed                                                                                                                                                                                       |
| Regular GitHub Actions      | Lightweight workflow implemented; hosted result is recorded in PR checks                                                                                                                     |
| Full regression             | Preserved as `pnpm check:full` / manual workflow; not executed for this milestone                                                                                                            |

Critical coverage includes API/schema errors, read-only verification, absent/invalid credentials, deadlines, no retries, concurrency, pricing freshness/absence, consent ceilings, budget exhaustion, pending/timeout reservations, overrun stop, duplicate/restart safety, save conflicts and persistence, exports, narration coverage and valid/forged production/audio associations. Existing ElevenLabs critical safety tests passed with mocked MP3 responses. All provider responses in automation are mocked; no paid OpenAI call or repeated paid ElevenLabs call was made.

Initial validation found test-fixture typing/default setup issues, which were fixed. Browser testing initially found the owner's standard API port occupied; the test configuration now uses 5301/5273 and does not stop the owner session. Upstream Zod annotation and browser color-environment warnings remain non-failing.

## Limitations / manual verification

- No live OpenAI account/key/model-generation entitlement, output quality or actual bill has been verified. Owner must explicitly approve a minimal paid smoke test; exact setup/enable/disable steps are in README. ChatGPT Plus does not establish API credit availability.
- Prices are dated operator-maintained estimates, not live account quotes. Default input ceiling includes possible cache-write charges; no account balance, discount, tax or actual invoice is invented. Review/update pricing before expiry or changing models.
- Approximate 140 words/minute is not actual audio duration and varies by language/voice. Generated plans may be rejected after a paid request if schema/timing/coverage fails. Facts, rights and source accuracy need owner review.
- Local single-owner filesystem storage; 50 content versions, 2 MiB/document, 1000 records/category and 100 MiB cap. No archive/delete UI, automatic stale-lock recovery, uncertain-outcome reconciliation or paid retry override. Keep the entire private ledger/fingerprint key; stop the API and review provider usage before recovery.
- Content versions preserve packages; brief/status remain current metadata. Narration handoff is memory-only until the saved production is reopened/transferred. Long TTS scripts require deliberate edits or limit configuration, never automatic paid splitting.
- Native iOS/physical-device installation and full visual/navigation regression were not rerun. No public deployment, Supabase, rendering, publishing, scheduling or automation was added.
- Owner approval is needed only for real API spending/model budgets and any later merge. P0.5 PR remains unmerged for review.

**Stop at P0.5. P0.6 Google Flow/Veo integration has not begun.**
