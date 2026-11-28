# Status — 2026-11-28

## P0.3 — approved and merged

Verified PR #1 remained open/mergeable, its head exactly matched owner-reviewed `1a545a20d0ce1581b52724e38e1ebd51942eddb5`, and its hosted Foundation CI run [46195843314](https://github.com/tobisen/content-studio/actions/runs/46195843314) had succeeded. Merged with an expected-head SHA guard as `ad06d5d46bf04fb45e125c1f252e8c457d6a19f4`. Updated local main by fast-forward and created `feature/p0.4-elevenlabs` from that commit. No unreviewed P0.3 changes were merged.

## P0.4 ElevenLabs — implemented, awaiting review

- Real server-only ElevenLabs HTTP adapter: explicit read-only verification, independent permission/capability reporting, paginated voices, supported TTS models/settings and subscription/credit snapshots when permitted.
- MP3 generation with Zod validation, default 500-character cap, configurable limits/deadlines, bounded provider concurrency and one generation at a time. No automatic paid retries or page-load generation.
- A separate local Bearer token, exact loopback Host/Origin checks and Fetch Metadata guard protect voice operations and audio/history. Provider key never reaches the browser. Live generation defaults disabled and requires explicit local enablement plus UI confirmation.
- Durable private filesystem UUID records and persistent HMAC fingerprints are reserved before dispatch. Successful replay returns the original result; conflicting or identical duplicate submissions and uncertain outcomes stay blocked, including across restarts.
- Voice Studio has voice/model selectors, script/counter, applicable controls, conservative estimates, a spending confirmation dialog, loading/errors, playback, measured MP3 duration, download, local saving/history and optional remaining account credits.
- Library shows actual saved local audio separately from fictional production samples. Settings shows ElevenLabs configured/verified/limited/unavailable state; other providers remain labelled mocks.
- Usage audit events and disk records retain model/count/timestamp/state/optional reported usage, never plaintext scripts, keys, local tokens or raw sensitive provider responses.
- Original navigation, channels, themes, dashboard, API connectivity and static-only PWA behavior remain intact. All relevant docs and local/owner smoke instructions updated.

## Observed validation

Local toolchain: macOS, Node **22.23.5**, pnpm **9.15.4**, Playwright Chromium. A temporary Node 22 toolchain was used; system Node was not changed.

| Check                                      | Observed result                                                                                                                                                                                       |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile --offline` | Passed; lockfile up to date                                                                                                                                                                           |
| `pnpm check`                               | Passed end to end on final application sources                                                                                                                                                        |
| ESLint                                     | Passed with zero warnings                                                                                                                                                                             |
| Strict type checking                       | Passed across all five packages and tool/test configuration                                                                                                                                           |
| Vitest                                     | **82 tests passed in 10 files**                                                                                                                                                                       |
| Production build                           | Passed for all workspace packages; Vue/PWA and bundled Node ESM API generated                                                                                                                         |
| Playwright desktop/mobile                  | **21 passed, 1 intentional desktop skip** of the mobile-only drawer test                                                                                                                              |
| PWA                                        | Chromium installability, offline reload and API cache exclusion checks passed                                                                                                                         |
| Voice browser coverage                     | Explicit confirm/cancel; actual fixture playback/duration; MP3 download; saved Library access; model controls; unavailable usage; rate limit with no retry; no-key application                        |
| Backend/provider coverage                  | Success, invalid inputs, missing key, disabled flag, permissions, exhausted credits, rate limit, provider failures, timeouts, duplicates/restarts, concurrency, storage failures and secret isolation |
| Visual review                              | Desktop dark and 390px mobile light inspected with intercepted fixtures only; no live account evidence                                                                                                |
| `pnpm audit --prod`                        | No known production dependency vulnerabilities reported                                                                                                                                               |
| `git diff --check`                         | Passed                                                                                                                                                                                                |

Automated tests never use an owner key: Vitest guards unexpected global fetches, provider tests inject mocked fetch responses and temporary directories, and browser tests blank the production API's credentials/enable flag while intercepting configured voice scenarios. The MP3 is an original silence fixture; fixture balances are not real account data. Hosted CI runs the same gates; its result is reported in the PR checks.

Initial validation found a Vue confirmation handler build issue, selector label issues and a mobile test navigation issue; they were fixed before delivery. Upstream Zod annotation comments still produce non-failing Rollup warnings; inherited browser color flags produce non-failing harness warnings.

## Limits and live verification

- **No live ElevenLabs read or paid generation was performed.** The owner key was not accessed. Actual key scopes, account entitlements, voices/models, account balance, real MP3 output and billing remain unverified. README contains exact local setup and a one-request, 31-character owner-approved smoke procedure.
- Unknown credit estimates and absent `character-cost` headers remain unavailable. Account usage is a timestamped snapshot; provider billing remains authoritative. No monetary monthly budget is enforced.
- Duplicate protection is deliberately conservative, including failed identical requests. There is no automatic resend, retry override or uncertain-outcome reconciliation endpoint. Check the provider dashboard before deliberately changing input for another take. Keep the ledger and fingerprint key intact.
- Filesystem persistence is for one local API process and one owner, not distributed exactly-once execution, multi-user access or Supabase. History displays the latest 100 per channel; storage stops at 1000 attempt records or quota. No asset deletion/archiving UI exists yet.
- Streaming, voice cloning, audio effects, dictionaries and optional clone strength are not implemented. Unknown model families use provider defaults; provider validation remains authoritative.
- Provider-side retention follows account settings. Local history/logs omit text, but audio necessarily contains narration. No zero-retention entitlement is assumed.
- Native iOS and physical-device installation remain untested; mobile coverage is Chromium emulation. No public deployment, workspace authentication, queue, FFmpeg or publishing is included.
- P0.1 account/API feasibility questions remain open for future providers. Google AI Pro is owner-confirmed; Flow credit reuse and OAuth permissions remain unverified.

**Stop at P0.4. OpenAI integration has not begun. Do not merge P0.4 without review.**
