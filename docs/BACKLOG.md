# Roadmap

- P0.0 Repository and access — done.
- P0.1 Feasibility — ongoing: verify actual account/API capabilities and costs.
- P0.2 Documentation — baseline.
- P0.3 Foundation — approved and merged as PR #1: pnpm monorepo, Vue PWA, local API health endpoint, responsive navigation, channel selector, theme, integration status placeholders, env validation, CI, tests. Acceptance: local startup, installability, desktop/mobile navigation, health endpoint, lint/typecheck/unit/E2E/build pass. No live APIs.
- P0.4 ElevenLabs — approved and merged as PR #2: server-side adapter, read-only verification, paginated voices/TTS models, usage snapshots, protected and bounded MP3 generation, playback/download, local Library/history, cost controls and mocked tests. Owner accepts reported startup/auth/connection/voice/model checks and apparent synthesis; download/persistence/credits remain independently unverified.
- P0.5 OpenAI — reviewed and merged as PR #3: Content Engine, strict packages, local versions/exports, narration handoff, usage and conservative budget controls; targeted lightweight CI. Owner confirmed connection/model access and real package generation; live save/handoff/billing remain independently unverified.
- P0.6 Media Studio — reviewed and merged as PR #4 after exact-head/green-CI verification and the existing synthetic local-media smoke. Real-media/codecs/mobile remain manually unconfirmed. Direct API remains disabled; no paid calls.
- P0.6.1 Chrome Extension / Flow Companion — reviewed and merged as PR #5 after exact-head/CI and available local smoke verification. Authenticated Flow/native owner Chrome behavior remains unconfirmed.
- P0.6.2 Flow Smart Interaction — approved PR #6 merged after exact 320858a/green-CI and available isolated smoke verification. Owner confirms access/inspection/v2 export/prompt discovery. Picker remains unavailable live; fixture success is not live evidence. Guided queue/copy/preparation/import retained.
- P0.6.3 Live Flow Prompt Integration — explicit protected contenteditable insertion, bounded read-back and read-only verification, combined prepare/insert and safe local next-scene preparation after import. Actual editor behavior/live smoke awaits owner; model/settings, monitoring/download automation and all generation/spending remain outside scope. New PR required; do not merge without review. See FLOW_PROMPT_INTEGRATION.md and STATUS.md.
- P0.7 FFmpeg — render vertical film with synchronized narration, captions and QC.
- P1 Channel management — Supabase/auth/RLS, YouTube/Instagram read-only sync, library, dashboard, calendar.
- P2 AI Strategist — recommendations, channel memory and experiments.
- P3 Studio — scene editing, media providers, versions and previews.
- P4 Publishing — OAuth, approvals, scheduled publishing and reconciliation.
- P5 Automation — durable workflows, limits, alerts, emergency stop.
- P6 Growth & revenue — costs, revenue, experiments, additional channels.
  Do not advance without milestone review.

P0.3 ships the local application, mock provider boundaries, inactive worker contracts and automated validation. P0.3 review is complete and its approved commit is merged. P0.4, P0.5, P0.6 and P0.6.1 are reviewed and merged. Review P0.6.3 before proceeding; P0.7 rendering has not started. Subsequent milestones are unchanged. See STATUS.md for implementation evidence and limitations.
