# Google video feasibility — checked 2026-11-29

## P0.6.2 Smart Interaction

Public Flow remains sign-in-only in this environment. [Official creation instructions](https://support.google.com/flow/answer/16353334) document model/video-mode, aspect-ratio, count, length and Generate concepts, but no authenticated DOM/control contract was verified. [Official asset management](https://support.google.com/flow/answer/16935308) documents ordinary download; no stable download-to-storyboard identity or supported automatic byte-transfer API was verified.

Implement the requested owner-assisted fallback: one bounded read-only scripting/activeTab diagnostic of relevant visible controls, closed-vocabulary sanitized export and explicit unsupported state. No prompt/credential/account/value/URL/network extraction, clicks or generation. Guided queue and explicit local-file drop reduce supported manual work. Actual prompt insertion, settings values/apply, generation progress/completion observation and automated transfer remain disabled/unverified; fixtures prove boundaries, not Flow compatibility. [Full current matrix, terms uncertainties and eight manual workflow stages](FLOW_COMPANION.md). Existing subscription use stays owner-controlled and the direct Google API fallback remains disabled.

## P0.6.1 extension investigation

The legacy Flow URL redirects to `https://flow.google.com/`. Its unauthenticated public response has `X-Frame-Options: SAMEORIGIN`; the observed CSP headers do not contain `frame-ancestors`. Cross-origin embedding is blocked by X-Frame-Options. Use a normal Flow tab beside the extension side panel without modifying security headers. Authenticated application DOM/settings/progress/media and owner-specific automation permission remain unverified. Public robots.txt returned HTML, not a usable policy; this is not an automation grant.

Companion implements secure local storyboard/prompt access and owner-selected private import, with clipboard/manual paste/download fallback. No speculative prompt insertion, live status, session extraction, content scripts, automated generation, credit use or paid Google API. Chrome API capability is distinct from Google contractual permission. See [FLOW_COMPANION.md](FLOW_COMPANION.md) for sources, capability A–H assessment, actual observations, terms uncertainties and exact owner verification. Existing direct API retirement/fallback decisions below remain unchanged.

## Decision for P0.6

Ship **Google Flow assisted** as the default working mode. No supported external Flow-account generation/credit API was found in the official Flow documentation reviewed. This is a research finding, not a claim that Google will never offer one. Content Studio copies prompts and opens Flow; the owner generates/downloads there and imports here. No cookies, sessions, passwords, private endpoints or browser automation are used.

The requested Gemini **Veo previews are shut down**, including Lite. A direct adapter for those IDs would be unreliable. Use the explicitly permitted **disabled adapter boundary** for Mode B. The current replacement has a different Interactions/token-billing contract; a safe end-to-end spending/operation/retrieval implementation has not been validated here. Vertex additionally requires separate Cloud configuration and entitlement. Neither is silently substituted. No extra subscription, Google key or API spend is required for P0.6.

## Official findings

| Surface                     | Documented capabilities / migration                                                                                                                                                                        | Billing and authentication                                                                                                                  |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Flow Veo 3.1 Lite           | 4/6/8-second 720p text/frames-to-video; landscape and portrait. References require 8 seconds. No extension/video editing.                                                                                  | Existing Google account and eligible Flow access. Non-Ultra estimate 10 credits per output; Ultra 5. Actual settings/account authoritative. |
| Flow Omni Flash 1.2         | Text/frames generation, portrait/landscape; subscription features include longer clips, extension and upscaling. Limits vary by account/region.                                                            | Non-Ultra 360p estimate 1 credit/second through 10s then 2 per extra second; 720p 3 then 6. Record generated outputs, not just requests.    |
| Gemini API Veo 3.1 previews | `veo-3.1-generate-preview`, `veo-3.1-fast-generate-preview`, `veo-3.1-lite-generate-preview` shut down October 22, 2026.                                                                                   | Do not configure these IDs or assume Flow access makes them available.                                                                      |
| Gemini Omni 1.2 Flash API   | Current migration target, `gemini-omni-1.2-flash`, Interactions API; 3–15 whole seconds, 9:16/16:9, 360p/720p and upscaled 1080p/4K; native audio.                                                         | Server API key/project and paid-tier access. Separate API billing. Not implemented in P0.6.                                                 |
| Cloud / former Vertex Veo   | Official docs now redirect to Gemini Enterprise Agent Platform. `veo-3.1-generate-001` / Fast GA; Lite `-001` preview. 4/6/8s, 9:16/16:9; resolution depends on model. GA retirement May 4, 2027 or later. | Cloud project, IAM/ADC credentials, billing, region/quota and applicable consumption entitlement. Not implemented.                          |

Flow Fast/Quality and Omni 1.1 retire **December 5, 2026**; Veo Extend retired November 5. Prefer Flow Lite or Omni 1.2, and confirm current controls before each manual generation.

Flow subscription credits are **not treated as API money**. The API billing guide describes Cloud Billing accounts, projects and keys. No documented conversion of the owner's existing Flow credit pool into direct API usage was verified. Any separate promotional API grants/account entitlements must be verified by the owner; none is assumed. No live balance is read.

Current Gemini Omni API standard prices: input USD 1.50/M tokens; text output USD 9/M; video USD 12/M output tokens. The pricing guide gives 5,792 tokens per 720p second (about USD 0.0695/s, excluding other tokens). These are research figures, **not an implemented cost quote or allowance**. Cloud Veo pricing lists different model/resolution/audio rows and consumption options; check its live SKU units/contract before enabling a future adapter. Do not reuse Gemini pricing for Cloud or turn a Flow-credit figure into USD.

## Sources

All checked 2026-11-29; sources can change and owner entitlements were not inspected:

- [Flow credits](https://support.google.com/flow/answer/16526234) and [Flow features](https://support.google.com/flow/answer/16352836).
- [Google One credits](https://support.google.com/googleone/answer/16287445).
- [Gemini video / Veo shutdown](https://ai.google.dev/gemini-api/docs/video) and [deprecations](https://aistudio.google.com/docs/deprecations).
- [Omni generation controls](https://aistudio.google.com/docs/omni), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [billing](https://aistudio.google.com/docs/billing).
- [Cloud text-to-video](https://cloud.google.com/vertex-ai/generative-ai/docs/video/generate-videos-from-text), [Veo capabilities](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/veo/3-1-generate), [Cloud pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing), [Cloud authentication](https://cloud.google.com/vertex-ai/generative-ai/docs/start/gcp-auth).

## Disabled boundary / future acceptance

`DisabledGoogleVideoProvider` has no HTTP client: generation and polling reject with a typed unsupported error. API verification/generation routes also reject; UI reports configured credentials separately from unverified/unsupported capability. `GOOGLE_VIDEO_ENABLE_GENERATION` accepts only `false`; `true` fails server validation. A configured key stays server-side but is unused. There is no fake operation ID, generation status, USD ledger or background polling.

A future direct adapter needs a supported model/capability allowlist, independently reviewed dated pricing and hard reservations/caps, explicit separate-spend confirmation, persisted operation IDs, documented polling/retrieval, uncertain-outcome reconciliation and no resubmission/retries. Missing/stale pricing must block spending. These are intentionally not claimed as implemented controls on a live Google adapter.
