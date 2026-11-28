# Roadmap

- P0.0 Repository and access — done.
- P0.1 Feasibility — ongoing: verify actual account/API capabilities and costs.
- P0.2 Documentation — baseline.
- P0.3 Foundation — implemented, awaiting PR review: pnpm monorepo, Vue PWA, local API health endpoint, responsive navigation, channel selector, theme, integration status placeholders, env validation, CI, tests. Acceptance: local startup, installability, desktop/mobile navigation, health endpoint, lint/typecheck/unit/E2E/build pass. No live APIs.
- P0.4 ElevenLabs — server-side key, voices, bounded TTS, playback, usage where permitted; mock tests and one explicitly authorized live smoke test.
- P0.5 OpenAI — structured scripts/prompts, usage tracking and approval of API budget.
- P0.6 Flow/Veo — manual import first; optional official API after cost approval.
- P0.7 FFmpeg — render vertical film with synchronized narration, captions and QC.
- P1 Channel management — Supabase/auth/RLS, YouTube/Instagram read-only sync, library, dashboard, calendar.
- P2 AI Strategist — recommendations, channel memory and experiments.
- P3 Studio — scene editing, media providers, versions and previews.
- P4 Publishing — OAuth, approvals, scheduled publishing and reconciliation.
- P5 Automation — durable workflows, limits, alerts, emergency stop.
- P6 Growth & revenue — costs, revenue, experiments, additional channels.
  Do not advance without milestone review.

P0.3 ships the local application, mock provider boundaries, inactive worker contracts and automated validation. Review P0.3 before proceeding; P0.4 ElevenLabs has not started. See STATUS.md for implementation evidence and limitations.
