# Settings density and web-admin kiosks

Implemented 2026-11-30 within the approved admin modernization. Reuses public `@selfx/ui` components and the existing coss-adapted admin scope. No screenshots are generated.

## Settings density

- Configuration sections span the available width and align with the page header. Headings sit above the relevant controls.
- Default currency and upload-limit selectors are **192px wide**, capped by available space. On larger screens descriptions sit to the left of their control; smaller screens stack them.
- The three upload limits use tighter row spacing and simple separators. The Login Page form spans the section. Media URL, type and poster share a row on wide screens. Body and Bullets sit together, as do the two feature cards. The field groups stack on narrow screens.
- Width and spacing rules live in a Settings-only CSS module. Shared controls, colors, save behavior, values and validation remain unchanged.
- The existing browser script now asserts actual control widths and form bounds and records measurements in `settings-results.json`, in addition to its previous functional/accessibility checks.

## Kiosk list and dialogs

- `/app/kiosks` uses the scoped admin appearance, a flat named table and wrapping header actions. The duplicate Store devices heading/frame is removed. No speculative search or status filters were added.
- Failed loading is distinguished from an empty Store device list, with the existing Refresh action available for recovery.
- Pair New Kiosk and Pair Again use a compact dialog with a scrolling body and visible footer. Pairing exposes pending feedback and prevents close, Escape/backdrop dismissal and input edits while processing. Invalid/expired-code errors stay in the dialog for correction/retry.
- Unpair and Remove use compact controlled confirmations showing the target device. Requests keep the dialog open until success; a failed request remains visible for explicit retry. Pending controls are locked.
- Existing Configure, Pair Again, Activate/Deactivate, Unpair and Remove permissions and operations remain. The download link and its release-management destination are unchanged.

## Kiosk configuration

- `/app/kiosks/[deviceId]/edit` uses flatter Details, Display, Capture, Experience and Presentation Media sections with a responsive two-column layout where space permits.
- Labels are associated with the shared selectors. The current Store remains informational; no Store assignment control is introduced.
- Loading, unavailable/retry, announced errors and inline save success are explicit. The saved configuration version remains visible.
- Fields, selectors, upload control and navigation actions are disabled during save/upload. The action footer remains visible near the viewport bottom and exposes pending Save/Upload states.
- Upload / Replace Media is now a keyboard-accessible shared button activating the existing file input. The media preview is bounded; existing upload/replace, supported types, size limits, ordering, static/slideshow handling, fallback and configuration serialization remain.

All API helpers, Store-scoped endpoints, pairing payloads, configuration values/validation, device-state semantics and server authorization remain. No global fleet fallback or platform bypass was introduced. No backend, database, environment, integration implementation, public interface, mobile or Flutter kiosk file was edited. No dependencies, branches, commits, push or deployment were introduced.

## Edited and new files

| Status in this continuation | File | Purpose |
| --- | --- | --- |
| Edited | `frontend/web/app/app/settings/page.tsx` | Attach the compact section/row/form layout. |
| New | `frontend/web/app/app/settings/settings.module.css` | Page-local width, spacing and responsive control alignment. |
| Edited | `frontend/web/app/app/kiosks/page.tsx` | Scoped flat list, load states and compact pending/recoverable dialogs. |
| Edited | `frontend/web/app/app/kiosks/[deviceId]/edit/page.tsx` | Scoped configuration layout, labels, pending locks, retry and media-upload button. |
| New | `frontend/web/app/app/kiosks/[deviceId]/edit/kiosk-editor.module.css` | Editor-only responsive sections and sticky action footer. |
| Edited | `frontend/web/components/kiosks-page-config.test.tsx` | Pending compact pairing, unpair retry and failed-load regressions alongside existing lifecycle/isolation tests. |
| Edited | `frontend/web/components/store-kiosk-edit.test.tsx` | Pending field/selector locks and failed-draft retention alongside existing Store/rename authorization tests. |
| Edited, created in preceding stage | `frontend/web/scripts/verify-settings.mjs` | Actual width/form geometry assertions and recorded measurements. |
| New | `frontend/web/scripts/verify-kiosks.mjs` | Synthetic responsive/accessibility/lifecycle/configuration/upload/access checks. |
| Edited, created in preceding stage | `docs/admin-ui-poc/settings-results.json` | Fresh Settings checks and measured control widths. |
| New | `docs/admin-ui-poc/kiosks-results.json` | Kiosk browser verification output. |
| Edited | `docs/admin-ui-poc/README.md`, `docs/admin-ui-poc/settings.md` | Link this refinement and clarify that its density supersedes the initial Settings layout. |
| New | `docs/admin-ui-poc/kiosks-settings-density.md` | This report. |
| New | `docs/superpowers/plans/2026-11-30-kiosks-settings-density.md` | Scope, plan and completion evidence. |

Runtime changes are limited to three existing page files and two new local CSS modules. Earlier pending work remains intact.

## Verification and limits

- Baseline: **42 tests passed** across kiosk lifecycle/configuration, Settings and navigation. Four new checks failed for the expected missing compact/pending/retry behavior before implementation.
- Final focused run: **46 passed, 0 failed**, across four suites. Existing Store-only resource requests, pairing and configuration payloads, rename restrictions and platform-bypass denial remain covered.
- Frontend TypeScript, focused ESLint/format checks and isolated production build passed. All 67 pages generated; image-optimization warnings remain in unrelated components.
- Both browser scripts passed at 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light. Pages have no horizontal overflow. Compact dialogs fit with visible footers. Settings dropdowns measured 192px, and all three Settings sections and the Login Page form matched the available content width.
- Browser interactions passed for expired pairing-code retry/pending dismissal, exact new/re-pair payloads, unpair failure/retry, Activate/Deactivate, recoverable configuration Save with unchanged capture/experience payloads, synthetic PNG upload/pending locks/asset-reference serialization, Remove and load/Refresh recovery.
- View-only accounts cannot pair and have no Configure/Unpair/Remove actions. Configuration-only access cannot rename. Platform and no-Store accounts remain blocked by the existing Store-route rule without a kiosk-resource fallback request.
- Eight scoped axe scans cover light/dark Settings, kiosk list, pairing and configuration. The retained orange-primary/white-text action contrast finding is the only accepted exception; no whole-application WCAG certification is claimed.
- No unconfigured browser API calls or page errors occurred. `git diff --check` passed. Runtime diff review confirms that payload construction, configuration validators and upload helpers are unchanged apart from pending-operation guards.

All browser authentication, API reads/writes and media upload responses are intercepted synthetic fixtures. The PNG exists only in memory for the upload check. These checks do not prove physical-device pairing, live object storage, remote configuration delivery, fleet connectivity or production persistence. No real device or stored setting was changed. The user's local development servers were left untouched.

## Reproduce browser checks

Use an isolated localhost production preview and the existing external browser tooling:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-settings.mjs
node frontend/web/scripts/verify-kiosks.mjs
```

Both scripts accept localhost targets only and generate no screenshots. The isolated preview is stopped after verification.

## Delivery

For a future approved deployment, rebuild the three edited pages and two CSS modules with the previously pending shared admin migration. Tests/scripts/reports are development artifacts. This continuation requires no production environment edits, migration, dependency installation or backend deployment. The isolated placeholder-upstream build is a test artifact, not a production release.
