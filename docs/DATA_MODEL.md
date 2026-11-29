# Proposed data model (not yet implemented)

## P0.6.2 guided preparation

No persistent schema/database migration: preparation uses the existing scene `awaiting-generation` enum with optimistic project revision, never an observed Google operation. Guided readiness comes from selected take review plus explicit scene ready state. Workspace responses reuse existing Flow usage/rate schemas with backwards-compatible empty defaults. Diagnostic contracts are extension-local, have only enum labels/roles/types and coarse metadata, stay transient and are never stored with productions/assets. No verified Google settings or operation/download IDs are invented.

## P0.6.1 Companion addition

No new production/media database or migration. Shared companion contracts validate exact production UUID, numeric immutable version and existing ordinal scene ID; prompt updates require optimistic project revision. Import checks that revision under the existing store lock and retains the selected scene's saved prompt, source and fresh in-review association. Unknown Flow model is null. The only new authorization state is ephemeral: server token hashes/expiries and the panel's scoped memory-only token, neither stored in private production files nor browser storage. Observed Google generation states are not fabricated or persisted. See [FLOW_COMPANION.md](FLOW_COMPANION.md).

## Future relational model

Workspace → members and channels; channel → platform_accounts, ideas, productions, competitors, insights, experiments and budgets. Production → scenes, scripts, prompts, assets, renders; publication references render/asset and platform account. Analytics snapshots reference publication or account, with metric definition, period and source. Workflows → runs → jobs; approvals reference immutable render/metadata version. Cost events reference provider, job and production, with currency, units and actual/estimated flag. Notifications and audit logs scoped to workspace. Integrations store secret references only. Use UUIDs, timestamps, foreign keys, unique external IDs per account and workspace-scoped RLS. Assets have ownership, MIME type, storage path, provenance and rights. Define migrations and test tenant isolation before remote deployment.

## P0.3 implementation boundary

No database, migrations or durable content records exist yet. `packages/core` implements only the channel (`id`, `name`, `description`, `kind`), health and mock provider-status schemas. Initial channel ID is `extraordinary-earth`; `demo-workspace` is explicitly a sample channel. Browser localStorage holds only `cs-theme` and `cs-channel`. Dashboard metrics and sample productions are fictional static fixtures in `apps/web/src/lib/demo.ts`, not analytics snapshots or persisted production entities. Provider usage is unknown (`null`). Future worker envelopes include job/channel IDs, payload, idempotency key, attempt and retry limit, but have no storage or runtime. The proposed relational model above remains deferred.

## P0.4 local audio model

No database or migrations are introduced. The API stores MP3s and JSON attempt records under `apps/api/.data/voice` by default. A record has UUID, channel ID, voice ID/name, model ID, normalized character count, creation timestamp, pending/succeeded/failed/unknown state, typed error code, optional credit estimate, optional provider-reported `character-cost`, measured duration, bytes and saved flag. The private disk record also holds an HMAC fingerprint; it is stripped from public responses. The script and credentials are never persisted in records. A separate 32-byte private fingerprint key and per-fingerprint directory reservations preserve duplicate protection across API restarts and token rotations. Metadata updates use write-then-rename. Saved flags expose successful assets in Library; all successful audio persists for recovery even before saving. There is no deletion UI or multi-user isolation. Per-channel history is capped at the latest 100 displayed records; 1000 attempt records and a configurable disk quota bound storage. Keep the entire private directory together when backing it up.

## P0.5 local productions and costs

No database or Supabase. `CONTENT_DATA_DIR` (default `apps/api/.data/content`) contains `productions/<uuid>.json`, `requests/<uuid>.json`, `channel-profiles.json`, `.fingerprint-key` and an exclusive `.write-lock`. Production: stable ID/channel/status/current brief/timestamps and up to 50 immutable content versions (`manual`, `generated`, `edited`). Brief/status are current metadata. Packages contain concept, narration, scenes/prompts/timing, platform metadata and factual review notes. Narration metrics are derived, not invented model counts. Exports preserve saved history; unsaved editor content is separate and labelled.

Receipt: provider/model/input/output tokens (nullable), reserved USD, conservative estimated USD (nullable), actual billing null, UTC timestamp/month, channel/production ID, state/error, dated pricing/source/multiplier and private keyed fingerprint. The fingerprint is omitted from API results. Unknown requests retain reservations; data corruption fails closed. Limits: 1000 records/category, 100 MiB store with headroom, 2 MiB/document. No deletion/archive UI.

Channel defaults include language, platform, duration, tone/style/instructions, 9:16 and optional voice ID. Audio records add nullable production ID/version, with pair and reference validation. Existing P0.4 records default to no association without migration or asset modification. Future media providers can attach stable IDs to these production/version origins; no future adapters are implemented.

## P0.6 media and assembly

`MEDIA_DATA_DIR` defaults to `apps/api/.data/media`: private `files/<uuid>.bin`, `index.json` and exclusive `.write-lock`. Atomic index: assets, per-version projects, latest manifest per production/version, channel media profiles, manual Flow usage and optional owner balance snapshot. No existing content/audio data is migrated or rewritten.

Asset: association UUID and binary UUID, SHA-256, optional source-association UUID, original safe display filename, actual signature MIME/kind/bytes, nullable duration/dimensions/aspect ratio, metadata source (`ffprobe`, `image-header`, `unavailable`), owner-declared source/model, scene prompt snapshot, import date, channel/production/version/ordinal scene, scene fingerprint, owner review status/notes. Reattachment shares bytes but creates a new unapproved association. Same-file imports are detected across restarts; no automatic reassignment.

Project: production/version, optimistic revision, ordered scene state/prompts/composer fields/image prompts, selected take, notes and explicit readiness; assembly audio/resolution/source-audio preferences. States: planned, awaiting generation, media available, in review, approved, rejected, failed. No manual `generating` state is accepted. Scene identity comes from the immutable saved content version, not editable client IDs.

Manifest: stable snapshot UUID/date, production/version/project revision/channel/title, ordered scene references (approved assets only), narration segments, planned/known actual durations, transitions, aspect ratio/resolution/source-audio handling, saved narration reference, warnings and readiness. Project changes discard previous current snapshots; exported JSON remains historical and must be revalidated before P0.7 rendering. Stills have no actual duration. No automatic looping or final rendering.

Manual Flow event: UUID, owner timestamp of recording, model/requested seconds/output count, optional dated credit estimate, optional owner-confirmed credits and production/version/scene/channel. Balance is an independent optional owner-entered value/date, never automatically decremented or represented as live. Google API USD/usage/operation IDs do not exist because the adapter is disabled. Economy uses existing OpenAI/voice records without converting subscription credits to USD. Voice history follows its existing latest-100-per-channel read limit; cost summaries explicitly describe the local observed records.
