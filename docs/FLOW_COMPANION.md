# P0.6.1 — Content Studio Companion

Checked 2026-11-29. Local unpacked Chrome extension, Manifest V3 / Vue 3 / TypeScript / Vite. Its side panel accompanies the real Flow tab and shares Content Studio's existing productions, versioned scene workspaces and private media store. No separate production database, Google login, API billing, generation queue or rendering.

## Observed feasibility and remaining uncertainty

Public, unauthenticated observations, separate from account-specific assumptions:

- `HEAD https://labs.google/fx/tools/flow` returned HTTP 308 to `https://flow.google.com/`; the final response was HTTP 200. Flow's public document showed a sign-in entry, not an authenticated production editor.
- Final response included `X-Frame-Options: SAMEORIGIN`. That blocks cross-origin iframe embedding. Two CSP headers contained Trusted Types and script/object/base/worker policies; neither observed header contained `frame-ancestors`. This absence does not override X-Frame-Options. These are observations of the unauthenticated response only; authenticated routes may differ. No headers are removed or rewritten, and there is no iframe/proxy of Flow.
- `GET https://flow.google.com/robots.txt` returned HTTP 200 **text/html**, the application shell, rather than a usable robots policy. This is inconclusive, not permission for automated access. No crawling or live DOM automation was performed.
- Official Chrome documentation supports a side panel alongside a normal page, temporary `activeTab` access after toolbar invocation, isolated content scripts, validated extension messaging and download management. Browser capability alone does not establish Google's permission or a reliable selector in Flow.
- No authenticated Flow DOM, prompt selector, framework/editor behavior, visible settings/progress/media elements, account balance or owner-specific terms screen was inspected. No undocumented endpoints, cookie/session/token extraction, CAPTCHA handling or security bypass was attempted.

Sources: [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel), [Manifest V3](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3), [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging), [cross-origin extension fetch](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [downloads API](https://developer.chrome.com/docs/extensions/reference/api/downloads), [host match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns). Public application: [Flow](https://flow.google.com/).

## Capability assessment

| Capability                                     | Status                                                                                                             | Evidence / boundary                                                                                                                                                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Detect current Flow tab                     | Implemented but awaiting owner verification on live Flow                                                           | Exact HTTPS URL recognition for current `flow.google.com` and legacy/localized `labs.google/fx/.../tools/flow`. URL boundary tests pass; toolbar invocation supplies temporary tab access. No background tab scanning.                                                                    |
| B. Identify visible prompt input               | Unknown                                                                                                            | Authenticated editor unavailable. No speculative selectors deployed.                                                                                                                                                                                                                      |
| C. Insert scene prompt                         | Technically feasible with ordinary content scripts; reliability and applicable permission unknown, not implemented | No reliable authenticated editor contract was established. Clipboard fallback is implemented. No `scripting` or Google host permission is requested.                                                                                                                                      |
| D. Read visible settings                       | Unknown                                                                                                            | Read them manually in Flow. No invented model/duration/output count.                                                                                                                                                                                                                      |
| E. Observe generation progress                 | Unknown                                                                                                            | No scraping, polling or claimed live status.                                                                                                                                                                                                                                              |
| F. Detect generated media                      | Unknown                                                                                                            | No scraping of private URLs, network traffic or tokens.                                                                                                                                                                                                                                   |
| G. Download/import assistance                  | Implemented local file workflow; live Flow download awaits owner verification                                      | Owner uses Flow's normal download, selects one local file and explicitly imports it into the displayed version/scene. Browser downloads API is technically available but omitted: it manages downloads, not arbitrary filesystem reads. No download interception or silent reassociation. |
| H. Initiate generation / sequential processing | Unknown contractual support; unsupported by this implementation                                                    | No generation button simulation, Enter dispatch, queued scenes, unattended processing, retries or spending. Owner starts generation directly in Flow.                                                                                                                                     |
| Embed Flow in Content Studio / panel           | Unsupported by the observed response                                                                               | X-Frame-Options SAMEORIGIN. Side panel contains only local extension UI.                                                                                                                                                                                                                  |

The extension explicitly displays the unverified-interface state, preserves editable/copyable prompts, and offers manual import. It never claims insertion, generation, progress or output detection succeeded. Clipboard success means only that the browser accepted a clipboard write.

## Applicable terms

The [Flow help page](https://support.google.com/flow/answer/16353333?hl=en) points to Google's policies/terms and recommends desktop Chromium. [Google Terms of Service](https://policies.google.com/terms?hl=en) restrict abusive access, bypassing protective measures and automated access contrary to machine-readable instructions. The fetched general terms showed a United States country version; that is not proof of the terms applicable to this Swedish owner's account. The attempted Sweden-specific terms URL was unavailable through the research tool. Service-specific, country/account and in-product conditions remain to be checked by the owner.

No blanket contractual permission for Flow automation was verified. No blanket prohibition on ordinary clipboard use is inferred either. DOM insertion and observation need both reliable owner-observed interface evidence and review of applicable terms before implementation. Generation initiation/sequential processing remain disabled. Flow subscription credits are separate from paid Google APIs; the [P0.6 direct API fallback](GOOGLE_VIDEO.md) stays unchanged. No paid requests or new subscription were used.

## Security and permissions

Manifest permissions:

- `sidePanel`: display the local panel beside Flow.
- `activeTab`: inspect the active tab URL after the owner invokes the extension. No `tabs` history access or automatic page interaction.
- `clipboardWrite`: copy a selected prompt after an explicit click; no clipboard reading.
- Host permission `http://127.0.0.1/*`: extension-to-loopback HTTP. The declared pattern covers loopback ports; code fixes the API to **http://127.0.0.1:3001**, and extension CSP `connect-src` permits only that origin. Other ports, hostnames and remote backends are unsupported by this build.

No Google host permissions, `cookies`, `downloads`, `storage`, `scripting`, `debugger`, `webRequest`, native messaging, content scripts, web-accessible resources or externally connectable messaging. No remote code, HTML injection, inline/eval scripts, iframe or generic URL-fetch/message bridge. Since no content script exists, no private production data or backend credential crosses into a Google page. Only an owner's manual paste transfers a prompt.

The backend still binds to loopback and the existing web API Host/Origin/Fetch Metadata/local-token policy is unchanged. A **separate** `/api/companion/*` namespace requires exact Host `127.0.0.1:<API_PORT>` and exact `chrome-extension://<COMPANION_EXTENSION_ID>` Origin on every request, including reads represented as POST. Missing/wildcard/wrong origins fail. The ID allowlist defaults disabled. Any preflight grant is limited to that namespace, configured origin, POST and Authorization/Content-Type; no general API CORS is enabled.

Pairing requires the existing separate local token once. The server returns a random 256-bit, 30-minute credential restricted to workspace reads/open, scene prompt changes, private binary import and disconnect. This credential cannot access general web/provider/payment/review/publishing routes; the server retains only its hash in memory. Maximum eight active sessions and ten pairing attempts per minute. No sliding renewal or background keepalive. Server restart revokes all sessions.

The panel retains only the scoped token in memory, clears the entered local token immediately, and clears credentials/private data on disconnect, expiry or page unload. There is no persistent browser storage or credential in URLs/deep links. Disconnect attempts server revocation once and clears locally even if offline; an unreachable server-side session then expires naturally. Closing/reloading clears locally; unused server sessions expire after 30 minutes. Rotate the local token/restart the API if needed; do not reset usage ledgers. Never enter provider credentials in the panel.

## Installation and local pairing

1. Use Node 22.13+ (22.x recommended) and pnpm 9.15.4. From repository root run `pnpm install --frozen-lockfile`, then `pnpm build` (or `pnpm --filter @content-studio/extension build` for only the extension).
2. In desktop Chrome 116+, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the absolute directory **`<repository>/apps/extension/dist`**, not its source directory. No Chrome Web Store publication.
3. Pin **Content Studio Companion** in the extensions menu. Click its toolbar icon to open the native side panel. Copy the extension ID displayed in the panel or Chrome's extension card.
4. In the **existing ignored `apps/api/.env`**, add only `COMPANION_EXTENSION_ID=<that 32-letter ID>`. Preserve `LOCAL_ACCESS_TOKEN`, provider keys, paths, generation flags and all other settings. Do not add an extension Origin to `LOCAL_ALLOWED_ORIGINS`. Restart the existing API; do not start another process on its port. Run `pnpm dev` if the app is not running.
5. In the panel enter only the existing **local access token**, click **Pair local workspace**. The input clears. Connected status and the 30-minute expiry appear. The panel uses port 3001; this build does not support custom backend origins/ports.
6. Choose a saved production and storyboard version. Review channel, ordered scenes, planned durations, selected-take approvals and ready count. Select a scene, edit video/image prompts and **Save scene prompts**. Save or discard before switching scene/version/production. No generation occurs.
7. Open [Flow](https://flow.google.com/) normally in the same Chrome profile with the owner's existing authenticated session. Click the Companion toolbar icon while that tab is active, then **Check active Flow tab**. Copy a prompt and paste it into Flow. Review its actual settings/cost and start generation yourself if desired; this milestone requires no new generation.
8. Use Flow's standard download for an existing take, or select existing/synthetic local footage. Choose the source honestly, then **Import footage**. The panel explicitly shows the production/version/scene target; import saves edited prompts first and requires the resulting unchanged workspace revision.
9. Use **Open this scene in Media Studio** for preview/selection/review. This opens `http://127.0.0.1:5173/studio/media?production=...&version=...&scene=...&channel=...` without a credential. Unlock separately. Version/scene are validated against saved data; no token is transferred. Preview builds at 4173 can be opened manually with the same query.
10. Click **Refresh progress** after review in Media Studio. Click **Disconnect** when done. After rebuilding, use **Reload** on Chrome's extension card and pair again. Moving the unpacked directory can change its ID; update only the ID setting and restart the API.

## Media integrity and workflow states

One user-selected binary file per import uses the existing streamed MediaService: production/version/scene validation, immutable scene fingerprint, exact saved prompt snapshot, explicit source, duplicate SHA-256 detection, file/store quotas, signature/header/optional ffprobe inspection, atomic metadata and existing reviews. Unknown Flow model is stored as `null`; no provider setting is guessed. A stale project revision rejects before storage. The revision comparison and snapshot selection occur under the same media-store lock. New storyboard versions do not inherit selections or approvals. Imported takes are always `in-review`, never silently approved. Review and assembly readiness remain in Media Studio. A duplicate error identifies the existing asset; use Media Studio's explicit attach workflow for intentional reuse.

Local evidence currently supports `pending-scene`, `prompt-prepared`, `awaiting-review`, `approved` and rejected-selected-take `failed` presentation. `ready` is the separate existing explicit Media Studio flag. The extensible future sequence is pending scene → prompt prepared → awaiting owner generation → generation observed → media available → awaiting import → imported → awaiting review → approved / failed. External generation-related stages require actual observation or a deliberately labelled owner assertion before persistence; they are not synthesized by prompt copy, tab detection or timers. No new duplicate workflow database is introduced.

Failure behavior: clear connection/expiry/revision/duplicate/limit errors; editable text for manual copying if clipboard fails; ordinary local file chooser if Flow integration changes. No uncontrolled polling, automatic clicks/retries, remote URL imports or silent spending. A timeout during import can leave a successful import: check Media Studio before another attempt. Existing duplicate protection remains active. Preserve private stores, env and ledgers.

## Verification and remaining manual checks

Automated verification uses mocked unit boundaries and an isolated Chromium extension profile/API with local synthetic media, never the live Flow service. The browser harness maps the fixed production URL to an isolated port while preserving the actual extension Origin; it does not touch the owner's running backend. Its extension page test verifies unpacked loading/side-panel registration and panel content; physically opening the toolbar's native side-panel surface in the owner's Chrome remains manual.

Commands:

```sh
pnpm lint
pnpm typecheck
pnpm test:critical
pnpm build
pnpm test:extension
pnpm exec playwright test tests/e2e/media.spec.ts --project desktop
```

Record actual results in [STATUS.md](STATUS.md). No paid calls in tests. Full regression/mobile was not required for this isolated milestone.

Owner checks, without spending: load unpacked in the existing Chrome profile; open the native panel beside authenticated Flow; pair with the allowed ID; verify real saved channel/production/version/ordered scene text and durations; copy/paste without submitting; check tab detection; download an existing Flow output using its UI; import to the intended scene; verify prompt snapshot, unapproved take, metadata and duplicate error; review in Media Studio and refresh; disconnect/reload and confirm token/private content cleared. Verify real codecs/ffprobe/playback/mobile separately. Existing real-media/mobile checks remain unconfirmed.

For future DOM work, the owner can open Chrome DevTools **Elements** on the visible prompt editor and report only its public UI element type, accessible label and whether it uses a textarea or contenteditable editor. Also report visible settings/progress/download controls and link the terms shown in the account. Do not copy Network requests, cookies, storage, tokens, private source bundles or account data. No generation, script injection or test submission is needed for this inspection.

## Next automation opportunities

First complete owner verification and applicable-terms review. Then consider one explicit prompt insertion using a narrowly scoped, opt-in isolated content script, strict sender/message validation and visible editor identity, with local fixture tests and clipboard fallback. Verify the framework actually accepts the value without submitting. Treat visible observation and a supported download integration as separate reviewed capabilities. Never infer generation success from elapsed time or a download filename. Generation initiation/queues require independently confirmed contractual support and explicit credit controls before any future milestone; no such implementation is authorized here. P0.7 rendering is outside P0.6.1.
