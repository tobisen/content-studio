# Product vision

Content Studio is a private, AI-assisted multi-channel production and analytics PWA. First channel: Extraordinary Earth, English cinematic nature documentaries, primarily vertical Shorts/Reels. Goal: reduce manual work and improve sustainable monetization.

## Modules

Overview: channel KPIs, queue, costs and recommendations. Library: ideas, productions, assets, versions and publications. Studio: research, scripts, storyboard, prompts, video/image/audio generation, manual imports, timeline, captions, preview and rendering. Publishing: platform-specific metadata, calendar, approvals and scheduling. Analytics: per-platform history, retention where available, experiments and recommendations. AI Strategist: research, channel memory, competitor insights and actionable proposals. Automation: configurable workflows, retries, budget limits, audit and emergency stop. Economy: credits, subscriptions, usage and revenue. Settings: channels, provider connections, roles and preferences.

## Workflow

Idea → fact-checked script → storyboard → media generation/import → audio → render → QC → approval → publication → analytics → learning. Reuse assets across platforms. Never loop footage merely to cover narration; fit script to actual footage or request more footage. Start with human approval, later permit bounded automation per channel. Avoid repetitive low-value content.

## MVP

Installable PWA, login, channel profiles, account connections, imported posts, analytics, recommendations, ideas, media import and calendar. First technical milestone is local foundation and then ElevenLabs speech proof of concept.

## Implemented milestone boundary — P0.6

P0.3 is approved and merged. Studio now provides bounded ElevenLabs narration with explicit generation approval, local history/audio playback/download and saved local Library assets. Overview metrics and sample productions remain labelled demonstration data. Broader module workflows, accounts/authentication, media rendering and publishing remain planned. Content Engine now creates/edits/versions/exports channel-scoped production plans and hands narration to Voice Studio without automatic audio. OpenAI generation is explicitly enabled, confirmed and budget-controlled. AI facts remain unverified. Media Studio now supports assisted Flow prompts, private scene media imports/takes/reviews and assembly manifests. Direct video API remains disabled under the documented fallback. Library/Economy include real media and manual Flow records. No FFmpeg rendering or publishing.
