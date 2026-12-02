# Integrations

## P0.6.3 explicit Flow prompt editing

Owner-discovered prompt structure enables an explicit guarded insertion attempt using existing optional Flow-only permission/activeTab and normal authenticated UI. No extra Google host/permission/client, session extraction or private endpoint. Only the selected prompt text crosses into the isolated editing function; credentials/production identity do not. Same diagnostic semantics, separate uniqueness proof, bound overwrite consent, standard editing/input events and bounded read-back/read-only re-verification. Live input behavior is pending owner smoke; picker remains unavailable live. Local auto-next preparation does not insert or generate. See [current contract and public terms review](FLOW_PROMPT_INTEGRATION.md).

## P0.6.2 Flow Smart Interaction

Adds owner-initiated one-shot main-frame diagnostics through supported Chrome scripting/activeTab, with independent Flow URL guards, canonical-label sanitization, strict report validation and explicit export. No Google network client or credentials. Public research did not reach the authenticated editor; insertion/settings/monitoring/download automation remain disabled. Guided preparation persists through existing revision-checked Media Studio state; credits reuse labelled existing records/rates, and explicit single-local-file drop reuses private imports. Pairing stays restricted to 30 minutes and no paid operation is added. [Current capability matrix and exact owner checks](FLOW_COMPANION.md).

## P0.6.1 Chrome / Flow Companion

The local extension integrates with Content Studio's existing private production/media stores through explicitly configured extension-Origin pairing and short-lived restricted credentials. The owner's normal Flow tab retains its own authentication. No session transfer, Google credentials, account balance request, private API, Google host permission, content script or generation initiation. Prompt preparation/copying and owner-selected local-file import are implemented; actual Flow input/settings/progress/media DOM capabilities remain unknown. No extra subscription or paid call. The P0.6 disabled Google API fallback is preserved. [Dated feasibility, permissions, security and manual verification](FLOW_COMPANION.md).

## ElevenLabs — P0.4 implemented

The owner has an existing key; keep it exclusively in the ignored API environment. `packages/integrations/src/elevenlabs/provider.ts` implements official HTTP endpoints with Zod validation and sanitized output:

- `GET /v2/voices`, including pagination and voice-ID filtering for generation preflight.
- `GET /v1/models`, filtered to TTS-capable models, with documented controls and returned model rates when present.
- `GET /v1/user/subscription`, with independent permission handling and a timestamped usage/remaining-included-credit snapshot.
- `POST /v1/text-to-speech/:voice_id?output_format=mp3_44100_128`, only through local authorization, enable flag, limits, deduplication and explicit frontend confirmation.

Provider authentication uses only the server-side `xi-api-key` header. Fixed production origin, no redirects, no automatic retries, bounded concurrency/timeouts and bounded response bodies. Missing credentials, bad keys, missing permissions, exhausted credits, rate limits, invalid responses and timeouts have typed safe errors. All sensitive upstream data is discarded; no billing details, email, key or raw provider error reaches the browser.

Read-only connection verification reports each permission independently; it cannot prove TTS permission without spending. Subscription access may be unavailable. Returned model lists are not a promise that every model/voice pairing is entitled; provider validation remains authoritative. Settings shows configured/unverified/connected/limited/unavailable state from the last explicit verification. No external call occurs just by loading the app.

Voice Studio supports stability/similarity and documented speed/style/speaker boost for applicable model families. v3 uses discrete stability only; v4 exposes stability/similarity. Optional clone strength, audio effects, dictionaries, streaming, voice cloning and provider preview playback are outside this milestone. Unknown future models use provider defaults. Model/voice availability comes from the actual key after owner configuration.

Official references consulted on 2026-11-28:

- [API authentication](https://elevenlabs.io/docs/api-reference/authentication)
- [List voices](https://elevenlabs.io/docs/api-reference/voices/search)
- [List models](https://elevenlabs.io/docs/api-reference/models/list)
- [Get subscription](https://elevenlabs.io/docs/api-reference/user/subscription/get)
- [Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)
- [Voice settings and model differences](https://elevenlabs.io/docs/eleven-creative/playground/text-to-speech)
- [Generation response cost headers](https://elevenlabs.io/docs/api-reference/introduction)
- [Key permissions and quotas](https://elevenlabs.io/docs/overview/administration/workspaces/api-keys)

Implementation/testing evidence: all automated responses are mocked; original silence MP3 fixtures test actual local decoding/duration. No live account verification, permission test or paid generation was performed. See README for exact local configuration and the optional owner-approved short smoke test. Provider retention is governed by the owner's account; enterprise zero-retention is not assumed.

## Other providers

Google AI Pro is owner-confirmed; P0.6 now implements assisted Flow and private import. Direct API credit reuse is unverified and generation remains disabled; see the P0.6 section and dated feasibility findings. No browser automation is added.

OpenAI is implemented in P0.5 as described below; real account verification remains an owner task.

YouTube/Instagram OAuth scopes, quotas, account eligibility and publishing permissions remain unverified. Begin read-only in their milestones. FFmpeg remains a planned local renderer, not invoked by this integration. Supabase is not installed or provisioned. vidIQ remains optional research. Their foundation status cards are explicitly mock/not configured.

## P0.4 owner verification — 2026-11-29

Owner reports startup, local authorization, ElevenLabs connection and voice/model retrieval confirmed; real audio generation appears to work. Download, persistence and exact credit consumption are not independently verified. Owner accepts this smoke test and approved PR #2. Do not repeat paid ElevenLabs generation during P0.5.

## OpenAI — P0.5

Server-only native HTTP adapter: explicit `GET /v1/models/:id` verification and paid `POST /v1/responses` strict JSON Schema. Model retrieval does not verify generation permission, API balance or billing. Credentials stay in server Authorization headers. Store false is not a zero-retention promise. No tools, web research, automatic retries or page-load inference. Typed authentication/quota/rate/deadline errors are sanitized; incomplete/refused/invalid outputs retain usage/reservation evidence without a retry.

Generation defaults disabled and requires separate local authorization, explicit enablement, UI confirmation, current pricing and durable budget/duplicate checks. Configured model allowlist defaults to `gpt-6.1-terra`, a supported efficient model as of 2026-11-29; no deprecated older default is assumed. Custom models/entitlements require owner verification and matching pricing/response identifiers. No owner OpenAI key or live paid generation was used during implementation. ChatGPT Plus is not evidence of API credits.

Official sources consulted 2026-11-29: [quickstart](https://developers.openai.com/api/docs/quickstart), [Responses](https://developers.openai.com/api/reference/resources/responses/methods/create), [structured output](https://developers.openai.com/api/docs/guides/structured-outputs), [model/pricing](https://developers.openai.com/api/docs/models/gpt-6.1-terra). README provides exact configuration and an optional owner-approved minimal live test. Other providers remain deferred; assisted Flow/media is described below. P0.7 rendering has not started.

## P0.6 Google — assisted available, API disabled

[GOOGLE_VIDEO.md](GOOGLE_VIDEO.md) records current official capabilities, prices, authentication, retirement/migration findings and sources checked 2026-11-29. No supported Flow-account external API/credit conversion was verified. Existing Flow subscription use remains manual; it is not interchangeable with paid Gemini/Cloud API billing.

Gemini Veo preview endpoints were shut down October 22, 2026. P0.6 uses the request's fallback: `DisabledGoogleVideoProvider`, no HTTP client, typed unsupported generation/polling, unsupported verification route, empty supported-model list and no claim of live access. Optional `GOOGLE_API_KEY` stays server-side and unused. `GOOGLE_VIDEO_ENABLE_GENERATION` accepts only `false`; true fails validation. Supported Omni Interactions/Cloud Veo migration paths are documented, not silently substituted or charged. No uncertain Google generation can be created here; future reconciliation/polling must precede any adapter enablement.

Flow assisted opens the official service with `noopener`/`noreferrer`, composes/copies deterministic prompts, accepts private manual imports and records owner review. No browser sessions, cookie extraction, remote imports or Flow automation. Metadata comes from signature/header/optional ffprobe inspection, not Google account APIs. No new subscription or paid test is required.

Owner P0.5 evidence: startup, OpenAI connection, `gpt-6.1-terra` model access, real package generation and positive initial content assessment reported. Save/reopen, narration handoff and exact billing were not independently verified in that live test. No paid OpenAI/ElevenLabs repeat is performed for P0.6.
