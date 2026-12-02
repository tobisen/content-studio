# Decisions

## P0.6.3 live verification fix — 2026-12-02

- Continue PR #7, no merge. Owner confirms one eligible editor/zero other/two candidates and visible insertion; exact-match failure remains. Do not infer the specific live DOM cause without the sanitized report or claim full live persistence.
- Replace innerText-only equality with strict structural-and-rendered proof. Keep exact distinct from narrowly justified representation equivalence (paragraph boundaries, one-for-one NBSP, canonical NFC/line endings). Never accept missing/reordered words, removed blank lines, indentation/tabs or unknown hidden/editor content via a broad normalizer or textContent fallback.
- Use explicit BR nodes to preserve line breaks through style stripping; stay within the existing element/input bounds before editing. Strengthen overwrite snapshot binding with raw textContent as well as rendered text. Existing consent, pairing, origins/permissions/context/deadlines, copy/import and no-retry/generation/spending rules remain.
- Add only strict structural/count/closed-category diagnostic snapshots and explicit bounded local JSON export. No prompt fragments, characters, hashes, HTML, labels, IDs, private URLs or credentials. Owner verifies the already-inserted text read-only first. Stop at P0.6.3; no P0.7.

## P0.6.3 — 2026-11-29

- Verified approved PR #6 head 320858a and successful CI 46292817910; existing isolated native extension/import and Media Studio smokes passed again before expected-head owner-authorized merge 2614f56824d1ebbeb10eab5bee79a6c6d71d76b5. Created feature/p0.6.3-flow-prompt-integration. Owner confirms prompt discovery/v2 export; picker is unavailable live. Do not claim live picker success.
- Use actual owner-observed main-frame light-DOM div/contenteditable=true/role=textbox/multiline shape and existing Swedish/English semantics. Normalized Prompt is not a literal-selector contract. Diagnose uniqueness separately because the owner report reached structure/control limits. Scope mutation narrowly; ambiguous, unknown, rich or over-limit cases fall back to copy.
- Public Google/Flow/Google One/policy terms reviewed; account/country/in-product entitlement is not certified. Enable only explicit owner editing, with standard Range/beforeinput/input, protected expiring replacement and bounded immediate/post-update read-back. Explicit re-verification is read-only and never refills missing text. No generic bridge, framework internals, cookies/private APIs, submission, generation or spending. See current terms/evidence details in FLOW_PROMPT_INTEGRATION.md.
- Combined prepare/insert reuses existing revision-safe local media state. Successful import may prepare another prompted scene without footage/selection, but never insert automatically or approve. Preserve clipboard/import, pairing, optional Flow-only hosts and all data. P0.6.3 live smoke is pending owner Chrome access; offline tests are separate. Create a new PR, no merge and no P0.7.

## P0.6.2.2 owner-assisted control discovery — 2026-11-29

- Owner confirms access/injection/export now works; two nontruncated v1 reports found only videos (883 scanned/13 videos; 969/15). Treat this as owner evidence, not our inspection of their authenticated DOM. Production-control identity remains unknown.
- Investigate exclusions rather than raise the element cap: old English-only semantics, dropped unknown controls, header/nav exclusion, light DOM and video sample competition. V2 recognizes Swedish/English, keeps unknowns/aggregates, prioritizes editors/controls, traverses bounded accessible open shadows/same-origin HTTPS Flow frames and discloses boundaries/limits.
- Explicitly requested picker is a narrow temporary DOM/focus exception to read-only scans: shield/highlight, suppression of selection click/keyboard, fixed categories + random nonce, Escape/cancel/blur/pagehide/30 s cleanup and 500 ms trailing-click drain. No control activation or arbitrary JS/selectors/messages. Pairing/permissions/context guard both execution and result; no new browser permission.
- Export only closed-vocabulary structure and four bounded ancestors; owner category does not assert semantic verification. No raw HTML/IDs/classes/labels/values/private URLs. Richer v2 report export cap is 50,000 characters; candidate/structure caps remain 1,000 each, report 40 controls/four video samples. Reports expire after two minutes.
- Actual editor behavior, accepted input events/read-back and applicable automation permission remain unresolved. Document candidate native/editable-host investigation; ship no insertion/setter/event dispatch, private APIs, automatic generation/spending or P0.7. Retain secure pairing, optional Flow-only access, copy/import and all existing data. Continue existing PR #6, no merge.

## P0.6.2 owner-reported tab access fix — 2026-11-29

- Fix on existing feature branch/PR #6, without merging or starting P0.7. Owner observed unavailable tab URL/diagnostic failure beside authenticated Flow. Reproduced with Chrome 159.0.8154.6 real native action: automatic panel opening showed the panel but withheld URL access.
- Disable automatic action-panel behavior; normal action.onClicked opens the window's native panel and grants temporary activeTab. Use explicit panel-window tab lookup; no broad tabs permission, cached URLs or message bridge.
- Provide fixed optional flow.google.com host access requested only by an explicit button/Chrome consent, plus revocation. Preserve local auth/session/data and distinguish saved Chrome permission lifetime from 30-minute pairing. No automatic generation/spend or Google API/auth extraction.
- Return distinct static codes for missing permission, unavailable tab/URL, unsupported origin, injection failure, timeout, schema/context failure and denied/failed consent. Never copy raw Chrome exceptions into UI.
- Test native toolbar/side-panel execution, retention/revocation/restoration and actual compiled diagnostic on offline DOM. Headless consent is left pending, not auto-approved; owner tests Allow/Cancel/revoke. Prior normal-extension-tab/mocked tests alone were insufficient evidence for this reported lifecycle bug.

## P0.6.2 — 2026-11-29

- Verified PR #5 at approved `938fc29805c931bec8ba1ffb07a51e5e87e90ee1`, successful CI 46254066591, and both available local isolated browser smokes before the owner-approved merge. Merged with expected-head protection as `34c17916a4faf32fbc37207f66074668aa684301`; updated main and created `feature/p0.6.2-flow-interaction`. Authenticated Flow was not verified.
- Public application remains sign-in-only in research. Official creation docs describe standard video mode/model/ratio/count/length controls, not their actual DOM. Follow the requested fallback: owner-triggered sanitized diagnostics using scripting with activeTab and independent main-frame/origin guards, no Google host grant or page mutations. Export only canonical labels/roles/types; no arbitrary page text/values/URLs/credentials. Bound scans/results/time and discard on context change.
- Keep prompt insertion, actual settings read/apply, generation monitoring and download observation disabled until reliable UI behavior and applicable terms are verified. General terms/country variants do not establish this owner's automation entitlement. Do not invent selectors or count fixtures as live evidence.
- Improve the supported path now: combine save/copy/preparation in existing media state, guide remaining scenes/actions with local expected settings and honestly labelled credit references, refresh clean local state on focus and support explicit single-file drop. No unrelated download association or filesystem grants; existing duplicate/quota/snapshot/review pipeline is reused. No generation, spend, retry or new subscription. Stop at P0.6.2 before rendering.

## P0.6.1 — 2026-11-29

- Owner explicitly approved merging P0.6 after verification. PR #4 matched `ec4c842d21c9fae8ad650c67544218dc5b4e899b`, CI 46251013349 remained successful, and the existing isolated synthetic PNG import/review/manifest/browser smoke passed before merge. Merged with expected-head guard as `3ea16c248b7c2d0f84c7255f644180b8eb82b107`; main updated and `feature/p0.6.1-flow-companion` created. Real-media/codecs/mobile tests are still unconfirmed.
- Ship a local unpacked Chrome MV3 Vue side panel; do not embed Flow because the observed public response sends X-Frame-Options SAMEORIGIN. The legacy URL now redirects to flow.google.com.
- Keep existing web API authorization intact. Default-disable the extension boundary until an exact extension ID is configured. Issue restricted 30-minute credentials after explicit local-token auth; store server hashes and panel credentials only in memory. No general API access, provider credentials, persistent extension storage or messaging bridge.
- Reuse the existing media store and importer. Save only selected scene prompt fields, require unchanged workspace revision under the import lock, retain prompt/source/version/scene evidence, and leave approval to Media Studio. Deep links carry only validated identities; web unlock stays separate.
- Authenticated Flow prompt editor and applicable owner terms could not be verified. Do not ship speculative DOM selectors or claim successful insertion. Omit Google host/scripting/download permissions; keep clipboard and local-file transfer working. Detection uses temporary activeTab URL access after owner invocation. No Flow polling/automatic generation/retries or paid calls. Broader automation needs evidence and independent review; stop before P0.7.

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

## P0.4 decisions — 2026-11-28

- Merge P0.3 only after verifying PR #1 head equals approved `1a545a20d0ce1581b52724e38e1ebd51942eddb5` and CI succeeds. Merged as `ad06d5d46bf04fb45e125c1f252e8c457d6a19f4`; P0.4 branches from that main.
- Implement the official HTTP API with native fetch rather than introducing implicit SDK retries. Use official voices v2, models/subscription v1 and bounded MP3 TTS. Never call the provider from the browser.
- Separate provider API key from local authorization token. Require loopback Host, allowed Origin, Fetch Metadata checks and Bearer authorization for protected data and mutations. Generation remains disabled unless explicitly enabled locally.
- Connection status is cached configuration/last verification, not a live call on app load. Report resource permissions independently; synthesis permission stays unverified until an explicit generation attempt.
- Use durable local filesystem records and HMAC fingerprints before paid calls. Reserve request IDs exclusively and fingerprints atomically. Block ambiguous repeats instead of risking paid retries. Credential rotation does not reset fingerprints.
- Generate one MP3 at a time; bound provider concurrency, timeouts, response sizes, text and local storage. No paid retries or background generation. Keep worker contracts inactive.
- Measure actual MP3 duration locally. Save returned MP3s immediately for recovery; an explicit saved flag makes assets visible in Library. Keep plaintext scripts out of history and usage logs.
- Estimate credits only with returned model rates and known standard-rate voices. Show custom/unknown pricing as unavailable. Keep optional provider `character-cost`, estimates and account balance snapshots separate.
- Real-account entitlements and paid smoke testing remain owner tasks: no owner key was accessed and no live provider calls were made during implementation. Stop before OpenAI.

## P0.5 — 2026-11-29

- PR #2 matched approved `ad38f1ec6b166fbe8da671869daadc4a3b1e286b`, CI green; merged with expected-head guard as `5109dd088148489b768dcf09a6c81db5ce729d0b`. Owner accepts the reported live smoke scope; do not repeat paid ElevenLabs work.
- Adopt the permanent pragmatic testing policy in AGENTS/QUALITY: lint/types/build and targeted critical tests; lightweight regular CI; manual full regression. Preserve useful existing tests.
- Use supported efficient `gpt-6.1-terra` and strict Responses output, with no SDK retries, tools, web research or automatic paid calls. Older cheap models inspected were deprecated; model pricing/entitlements remain configurable and fail closed.
- Reuse local security and native fetch patterns. Keep separate filesystem production/request storage, keyed duplicates, atomic snapshots and a shared fail-closed lock. No new database/queue infrastructure.
- Reserve complete token ceilings before spending, include conservative input/cache allowance and track UTC monthly commitments separately from actual billing. No account balance assumptions.
- Store editable content versions; keep brief/status as current metadata, exports truthful about unsaved editor drafts, and narration transfer explicit with immutable production/version references. No automatic audio, truncation or paid splitting.
- Stop at P0.5; P0.6 Flow/Veo is not implemented. Real OpenAI paid smoke requires owner approval.

## P0.6 — 2026-11-29

- Verified PR #3 unchanged at `f1e517ce45a756d6222b15234496d4081a30424b` and CI 46202702362 green; merged with expected-head guard as `774c7b015ee28cf5baae9777c4dc97b6cfcf9ea2`. Owner accepts reported OpenAI live scope; do not repeat paid OpenAI/ElevenLabs tests.
- Make assisted Flow the default usable mode to use existing subscription access. No official Flow account API/credit conversion was verified. All Flow actions stay owner-operated; never invent generation progress.
- Official Gemini Veo previews retired October 22. Use the expressly allowed disabled adapter boundary, documenting Omni/Cloud alternatives and unvalidated billing/operation migration. No automatic paid substitution or new subscription. A key alone cannot enable the adapter; true enablement is rejected.
- Keep local filesystem storage and existing security. Stream uploads, identify actual signatures, bound disk/metadata/inspection, provide authorized file ranges and preserve generated filenames. Add only small server-side file-type/image-size libraries; optional ffprobe for inspection only. No renderer/queue/database.
- Use version-specific ordinal scene IDs with scene fingerprints, optimistic revisions and explicit reattachment/fresh review. Persist prompt snapshots/takes, owner notes and assembly snapshots; no silent old take reuse, automatic clip splitting or looping.
- Maintain credit units separately from API USD, manual entries separately from estimates, actual billing unavailable. No extra paid prompt composition or provider smoke test. Stop before P0.7 rendering.
