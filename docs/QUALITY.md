# Quality and release gates

## P0.6.3 live-verification follow-up

Target structural/rendered serialization, canonical Unicode/NBSP vs meaningful whitespace, paragraph/BR/empty/trailing lines, style stripping, re-render/focus persistence, word/order/punctuation loss, hidden/non-editable/unsupported/deep structures, and source-limit vs rendered separator counts. Never treat a raw textContent or innerText match alone as sufficient. BR creation must respect the prior element budget before input. Keep replacement binding exact even when visible text is unchanged.

Critical schema tests reject legacy reports, incomplete or dishonest success, unsafe nested fields/categories and unbounded counts. Offline browser fixtures test the actual serialized function. The real native toolbar/side-panel fixture verifies equivalent existing text without another input, performs an explicit real Blob JSON download to disposable storage, validates its strict export schema and checks that prompt/scene/token/URL strings are absent. Existing permission/pairing/import/picker tests remain; fixture picker success is still not live support. All Google URLs are intercepted offline, owner port 3001/profile/data untouched. [Owner reload and read-only verification first](FLOW_PROMPT_INTEGRATION.md#owner-reload-and-verification-of-the-already-inserted-prompt).

## P0.6.3 prompt integration gates

Critical CI includes flow-prompt-session and scene-workflow suites: fixed bounded text/nonce/deadline arguments without credentials/production IDs, protected follow-up replacement, access/origin/main-frame/schema/context/cancellation/timeouts and no retry, plus local next-scene eligibility/version/footage/review safety. Browser fixtures test Swedish recognized contenteditable with focusable=false, literal multiline/spaces/HTML text, standard input events, protected/changed/expired confirmations, duplicate and unknown editors, read-only/rich/limited refusal, visibility, immediate/delayed application rejection, blur/re-render persistence, cancellation and read-only re-verification without mutation.

Actual native toolbar/side-panel tests run the compiled combined prepare/insert action, no-write already-present path, Keep/Replace and explicit re-verification; generation counters stay zero. Existing paired import smoke checks auto-next preparation and unapproved media, duplicate/version/snapshot/review and clipboard fallback. All Google URLs are intercepted offline; backends/data are isolated on 5302/5303. Do not substitute those results for the required authenticated live insertion smoke. Owner already confirmed access/inspection/v2 export/discovered editor; picker is unavailable live. [Exact live smoke: insert only, no submit or spending](FLOW_PROMPT_INTEGRATION.md).

## P0.6.2.2 control-discovery gates

Critical controller tests cover fixed category/random nonce and isolated main-frame arguments, access/origin/category refusal, nonce-only cancellation, late-result rejection, closed schemas/category matching and bounded 31 s timeout with no selection retry. Existing pairing/client/import/permission tests remain required. Browser fixtures cover native click/double-click/key suppression without generation, highlight, multiline contenteditable preservation, English/Swedish semantics, unknown controls, header/nav controls, editor-before-video budget ordering, exclusions, open/closed shadows, same/cross-origin frames, sensitive refusal, origin/operation/session guards, Escape/cancel/focus/page lifecycle and 30 s expiry/cleanup. Every Flow URL serves an offline fixture; no owner profile, live Google request or credits.

The actual toolbar/native-panel test also starts the **compiled production picker** through its UI, selects Generate using native pointer input without activating it, and cancels using Escape. This exercises Chrome serialization, focus and permission lifecycle, not only page.evaluate or mocked APIs. Actual owner Flow controls/picker behavior still need the exact checks in [FLOW_COMPANION.md](FLOW_COMPANION.md). Two owner v1 exports verify access/injection/export only; they do not verify this new picker or prompt insertion. No insertion experiment or paid test is authorized here.

## P0.6.2 access-fix regression

`tests/extension/access.spec.ts` invokes Chrome's real Extensions.triggerAction on a tab target and attaches to the native side-panel renderer through public CDP. No Chrome API mocks or normal extension-tab substitution in this test. A disposable copy changes only the loopback API/CSP origin to isolated 5303; all Flow navigation serves offline fixtures. The test checks no initial access, real toolbar grant, native lookup/actual production diagnostic, same-origin retention, cross-origin revocation, typed fallback and toolbar restoration. It also starts the real optional-host request and verifies it is ungranted while Chrome consent is pending. Native Allow/Cancel completion remains explicitly manual, not automatically accepted in the harness. No owner Chrome profile/server or live Google page is used.

Critical access tests separately cover exact optional scope, direct gesture request ordering, denied/failed prompts, owning-window lookup, absent grant/tab/URL, unsupported origin, sanitized script failures, timeout and response validation. Existing paired import/queue tests remain in the focused browser run. No unrelated full regression required.

## P0.6.2 targeted gates

Add diagnostic boundary tests to lightweight critical CI: active origin/path, isolated main-frame target, no credentials/production arguments, cancellation before/after injection, changed tab/document, strict sanitized response/origin, timeout and no retry. API/core tests cover revision-safe selected-scene preparation, denial of forged statuses/approval/invalid scene/wrong Origin/selected takes, existing credit provenance and guided readiness/review transitions.

Focused Chromium fixtures exercise textarea/contenteditable/custom roles without changing prompt contents or submitting, password/email/username/account/raw-value/URL exclusion, exact origin self-guards, report/scan bounds and safe unknown-interface behavior. Every fixture request is intercepted before network, including synthetically named Flow URLs; these tests never load the real Flow editor. The existing unpacked-extension smoke is extended for prepare/copy, unsupported diagnostic fallback, real isolated file-drop import, chooser duplicate rejection, URL-drop refusal, explicit owner-review-to-next-scene synchronization and unchanged pairing/reload/disconnect. Authenticated injection/export/editor/settings/progress/download/native Chrome behavior remain owner verification; no live fixture is claimed.

## P0.6.1 targeted gates

New critical suites cover configured exact extension Origin/Host, local-token pairing, disabled default, invalid IDs/messages/contracts, bounded pairing/session expiry/revocation, unchanged existing authorization, no access to general/paid routes, no secret leakage/provider calls, optimistic scene prompt updates, exact import snapshots, changed-version separation and duplicate rejection. Extension client tests pin the origin, reject redirects, omit ambient cookies, clear credentials/abort requests, validate file/scene boundaries and preserve safe manual fallbacks. Manifest tests guard minimum permissions and absence of content scripts/external messaging/Google hosts.

Regular CI includes these mocked suites alongside existing critical safety tests, lint/types and all production builds, including the extension. `pnpm test:extension` is a focused opt-in Chromium test of the built unpacked extension with a temporary profile, isolated API and synthetic local PNG. It maps production port 3001 requests to isolated 5302 while preserving actual browser extension Origin; the owner's server and live Google service are never contacted. It checks side-panel registration and extension-page interaction, not the owner's physical toolbar UI. The existing Media Studio browser smoke checks regression after the deep-link change. Full visual/navigation/mobile regression remains manually available. Record results actually run in STATUS; authenticated Flow, native owner Chrome surface, real codecs and mobile remain manual.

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

## P0.6 targeted gates

Critical suites cover real private binary import and image inspection, executable/type spoof rejection, auth/Origin/secret isolation, size/quota/cleanup, ranged reads, duplicate/restart behavior, version/scene association integrity, stale-save rejection, explicit reuse/review, narration/media file references, readiness/manifest persistence and manual credits. Inspector tests cover missing ffprobe and failed inspection; video business-logic tests inject trusted metadata rather than pretending synthetic headers are valid decoded clips. No external Google calls occur.

One focused desktop browser flow uses the actual isolated Node API and a synthetic portrait PNG: edited prompt → import/preview → owner approval/readiness → reload → manifest export with missing-scene/audio warnings → filtered Library. Provider keys are blank and generation routes are blocked; all private data goes to a temporary test root cleaned afterward. Existing OpenAI/ElevenLabs critical suites remain in lightweight CI. Full visual/navigation/E2E regression is available manually, not repeatedly executed.

Physical mobile/MOV/codec playback, real Flow output quality and owner workflow remain manual verification. No new paid generation is needed: import an existing downloaded clip. Inspect visual anatomy, motion, continuity, prompt adherence, rights and facts manually; no AI visual inspection or assembly/render quality is claimed.
