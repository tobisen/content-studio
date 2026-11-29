# Status — 2026-11-29

## P0.5 completion / preserved baseline

PR #3 was verified unchanged at approved `f1e517ce45a756d6222b15234496d4081a30424b`, with successful [CI 46202702362](https://github.com/tobisen/content-studio/actions/runs/46202702362). Merged with expected-head guard as `774c7b015ee28cf5baae9777c4dc97b6cfcf9ea2`; main updated and `feature/p0.6-media-studio` created from it.

Owner-reported live P0.5 evidence: startup, OpenAI API connection, `gpt-6.1-terra` model access and real production-package generation confirmed, with a positive initial content assessment. Saving/reopening, narration handoff and exact billing were **not independently verified in that live test**. The owner accepts the scope and approves P0.6. Prior P0.4 owner evidence: startup/auth/connection/voices/models confirmed; real audio generation appears to work; download/persistence/exact credits remain independently unverified.

Existing API environment configuration, productions, audio assets and usage ledgers were preserved. No owner credentials were requested/read, no paid OpenAI/ElevenLabs smoke was repeated, and no Google paid request was made. Existing owner servers were left running; browser tests use isolated ports and temporary private storage.

## P0.6 — implemented, awaiting review

- `/studio/media` opens existing production versions/scenes, associated narration/timing/prompts, take state and progress. `/studio` remains Voice Studio; Content Engine remains functional.
- Default **Google Flow assisted** workflow: editable deterministic channel-aware prompts, copy scene/all video/image prompts, official Flow link, owner generation/download, private drag/drop or file import, preview/compare/select/approve/reject, review notes and explicit readiness. No fake manual generating status or extra OpenAI request.
- Streamed private imports, SHA-256 duplicates, authorized downloads/ranges, signature whitelist, safe filenames, bounded files/storage/inspection, atomic index and cross-process fail-closed write lock. Images use bounded header metadata; optional ffprobe inspects video. Unknown metadata is explicit and blocks readiness. No decoding/AI inspection claim.
- Version/scene hashes and optimistic revisions protect associations. New storyboard versions start empty; explicit attachment reuses bytes with a fresh unapproved review. Review/inspection resets readiness and invalidates current manifest snapshots.
- Filtered Library includes real media, existing saved audio and production packages, separately from demo examples. Playback/download stay authorized. No old data migration or replacement.
- Persisted/exportable assembly JSON includes approved selected references, order, planned/known actual timings, narration audio, format/resolution/transitions/source-audio preferences and readiness warnings. Creation checks files/sizes and saved narration origins. No looping/rendering/publishing.
- Economy/Settings expose Flow manual entries/balance snapshots, dated configurable non-Ultra estimates and separate API status; production costs keep OpenAI USD, voice credit units and Flow credits separate. Actual bills/account balances are not invented.
- Official Gemini Veo previews retired October 22, 2026. Use the request's **disabled direct API fallback**, with documented Omni/Cloud migration options; empty allowlist, unsupported verification/generation/polling and no HTTP client/paid operations. Key configuration alone cannot enable generation. [Feasibility and official sources](GOOGLE_VIDEO.md).

## Validation actually executed

Local macOS, Node 22.23.5 / pnpm 9.15.4. Added server-only `file-type` (already transitive) and `image-size`; updated lockfile. No paid calls in tests or implementation.

| Command / check                                                       | Actual result                                                                                                                                                                            |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`                                                           | Passed, zero warnings                                                                                                                                                                    |
| `pnpm typecheck`                                                      | Passed all packages and tool/test configs                                                                                                                                                |
| `pnpm test:critical`                                                  | **126 passed across 10 suites**, including existing ElevenLabs/OpenAI safety and new media/core/inspection tests                                                                         |
| Affected media/env/voice suites after integrity refinements           | Passed; no complete regression rerun                                                                                                                                                     |
| `pnpm build`                                                          | All workspace production builds passed, including static PWA and Node ESM API                                                                                                            |
| `pnpm exec playwright test tests/e2e/media.spec.ts --project desktop` | Passed against real isolated API: edited prompt → actual PNG upload/inspection/preview → owner approval/readiness → reload → manifest JSON/warnings → filtered Library; zero paid routes |
| `git diff --check`                                                    | Passed                                                                                                                                                                                   |
| GitHub Actions                                                        | Lightweight validation retained/extended; hosted result is linked in PR checks                                                                                                           |
| Full regression / mobile suite                                        | Not rerun; preserved in manual workflow under pragmatic policy                                                                                                                           |

Critical media evidence covers type-spoof/executable/SVG rejection, wrong-origin/token/no-secret exposure, size/quota/temp cleanup, authorized ranges, durable duplicate/restart handling, changed-version fresh review, stale writes, missing/short/wrong-ratio media, narration references, missing files, manifest invalidation, manual usage duplicates, corruption/stale-lock failure and absent/failed ffprobe. Video business-logic tests mock inspected metadata; they do not claim synthetic containers are decoded real clips. Existing speech/content tests are mocked, not live-provider evidence.

Validation found and fixed a URL version coercion bug and a Vue event expression build issue. Browser assertions were corrected to inspect textarea values and use in-app navigation (tokens intentionally clear on full reload). Upstream Zod annotations/browser color warnings remain non-failing.

## Known limitations / remaining owner verification

- **Mode A works; Mode B is disabled**, as allowed by the request. No live Flow API control, account balance lookup, Google operation persistence/polling or API cost ledger exists. Current Omni/Cloud migration/permissions/billing must be independently implemented and reviewed before enablement. Setting direct generation true deliberately fails startup.
- No new paid generation is needed to review P0.6: import a previously downloaded Flow clip. Real MOV/codec playback, physical mobile drag/drop/install, real video metadata using the owner's ffprobe installation, and the owner's end-to-end editorial workflow remain manual checks. Automated browser validation used a synthetic portrait image; no claim of real Flow quality assessment.
- Header/signature inspection is not full decoding, malware scanning or AI visual QC. Owner must inspect anatomy, motion, continuity, artifacts, prompt adherence, facts and rights. Without ffprobe, video duration/resolution/codec remain unverified and readiness is blocked. Stills use planned holds only in the future renderer.
- Local single-owner storage: default 2 GiB, 100 MiB/file, 1000 binaries/projects/Flow entries, 2000 take associations, 8 MiB metadata index. No delete/archive UI, automatic stale-lock/orphan recovery or transcoding. Browser preview holds one file Blob per opened preview. Follow README/architecture recovery and retain all existing provider ledgers.
- Narration must be a saved audio asset associated with the exact production version. Existing unassociated audio remains accessible but is not silently assigned to a production. Long/short clips require edited plans or more footage, never automatic looping/splitting.
- Assembly manifests are immutable exports/snapshots, not render approvals. Current index snapshots are invalidated by workspace edits; P0.7 must revalidate latest content version, project revision, files and reviews before rendering. Content-version changes are flagged rather than silently carrying footage forward.
- Flow credits are owner-entered/estimated, not a live allowance or API currency. Cost overview covers observed local records; the existing voice read boundary shows the latest 100 attempts/channel. Unknown values and actual billing remain unavailable.
- No full visual/navigation regression was rerun. No Supabase/auth/deployment/queues/rendering/publishing/scheduling were added. Owner approval is needed for later merge, any future direct API billing migration or live paid tests, not to use the local assisted import workflow.

**Stop at P0.6. P0.7 FFmpeg rendering has not begun.**
