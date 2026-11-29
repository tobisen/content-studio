# Development instructions

Read README.md and docs/ before implementation; they are the source of truth. Work one milestone at a time on feature branches and PRs. Never merge without owner approval. Preserve local env files, generated assets and existing functionality.

Use strict TypeScript, validate boundaries, keep credentials server-side and never commit secrets. Paid requests require explicit owner authorization and spending controls. Never perform paid calls in automated tests or publish content without authorization. Label mock/demo data, estimates, provider usage and unavailable billing honestly. Update STATUS.md and relevant decisions/docs with actual evidence.

Before every delivery run ESLint, TypeScript type checking, production build and targeted tests of changed critical functionality. Prioritize integrations, credential security, spending reservations/limits, integrity, duplicates, critical logic and publishing/automation safety. Preserve useful tests. Avoid redundant tests for visual components, basic navigation, simple forms, placeholders, demo data and temporary UI.

During development run affected tests rather than repeatedly running the entire suite. Run full E2E/regression at major milestones or when significant regression risks justify it. Regular CI is lightweight (lint, types, critical mocked tests, build); full regression is manually dispatched. Never trade critical safety/correctness for speed. Report tests actually run, limitations and remaining manual verification. Stop at the requested milestone.

P0.6 media: default to assisted Flow; no undocumented endpoints, session/cookie extraction or browser automation. Preserve all existing private content/audio/media and usage ledgers. New storyboard versions require explicit media reassociation/review. Never treat exported assembly snapshots as current without revalidating versions, revisions, files and approvals. No paid OpenAI/ElevenLabs repeats for this milestone. Direct Google API remains disabled under the documented feasibility fallback; do not enable without a supported, reviewed cost/operation implementation. P0.7 rendering is outside P0.6.
