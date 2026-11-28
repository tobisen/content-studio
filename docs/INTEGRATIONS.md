# Integrations

Google AI Pro confirmed by owner; direct Flow API using subscription credits is unverified. Start with manual clip import; evaluate official Veo API separately, no browser automation unless permitted and approved.
ElevenLabs: owner created API key; Starter assumed, not verified against account. Official API is intended for TTS; test permissions, voice access and usage endpoints. Never request key in chat or commit it.
OpenAI: separate API billing from ChatGPT subscription; key and budget pending.
YouTube: Data API and Analytics API; verify OAuth scopes, quotas, upload restrictions and review requirements. Instagram: official Meta API, verify account type, permissions, publishing and insights eligibility. Begin read-only. FFmpeg: local/server render, no external API. Supabase: planned, not provisioned. vidIQ: optional research source, verify capabilities.
Record actual test evidence, API versions, costs and limitations as integrations are implemented.

## P0.3 implemented status

`packages/integrations` contains generic provider contracts, capabilities, `ProviderError` codes and mock status adapters for ElevenLabs, OpenAI, Google Veo/Flow, YouTube, Instagram, vidIQ and FFmpeg. `/api/integrations` serves validated mock statuses; Settings consumes them through the local backend and handles unavailable/retry states. Every adapter is `mode: mock`, `status: not-configured`, with unknown usage (`null`). No credential form, SDK, remote request, synthesis, rendering, OAuth or account test exists. Supabase is not installed or provisioned. No paid or live calls were made. ElevenLabs work is reserved for P0.4 and has not started.
