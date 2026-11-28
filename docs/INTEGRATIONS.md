# Integrations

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

## Other providers — unchanged/deferred

Google AI Pro is owner-confirmed; direct Flow API/credit reuse remains unverified. Start with manual clip import; assess official Veo API separately. No browser automation or paid generation is added.

OpenAI remains a mock status adapter only. API billing, key and budget are pending; ChatGPT subscription is separate. No OpenAI implementation has begun.

YouTube/Instagram OAuth scopes, quotas, account eligibility and publishing permissions remain unverified. Begin read-only in their milestones. FFmpeg remains a planned local renderer, not invoked by this integration. Supabase is not installed or provisioned. vidIQ remains optional research. Their foundation status cards are explicitly mock/not configured.
