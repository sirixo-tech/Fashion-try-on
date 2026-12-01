# Settings admin UI refinement

Implemented 2026-11-30 as the next approved admin modernization group. Runtime changes are limited to `/app/settings`, using the existing public `@selfx/ui` components and scoped coss adaptations. No screenshots are generated.

The Settings sections and Login Page form now align with the page header across the available width. Dropdowns stay compact, and related login fields share responsive rows. Browser measurements are in `settings-results.json`. [Settings density and kiosk refinement](kiosks-settings-density.md)

## What changed

- Virtual Try-On, Media Upload Limits and Login Page use flat sections with clear headings and responsive description/control columns. Smaller viewports stack naturally. Unnecessary table/card frames and nested boxes are removed.
- Virtual Try-On and upload limits explicitly say that changes save immediately. Login Page explicitly says that edits apply through **Save Login Page**. The existing save timing and payloads remain.
- Currency/media selectors and both checkboxes use the public shared controls, retaining green selected/hover dropdown states, orange primary and existing secondary buttons. Checkboxes have explicit label associations. Feature-card Title and Description fields have visible labels and unique accessible names.
- A single initial/refresh loading state replaces three separate loading messages. Initial failure shows an unavailable state and an announced error; Refresh retries through the existing loader.
- Saving shows a spinner/live status and disables Refresh, immediate-save controls and draft fields until the request finishes. Login-page Save also shows pending feedback. Success is inline rather than a floating orange notification, and errors are announced. A failed login save retains the draft for retry.
- No modal was added: these settings are in-place controls and an existing draft editor, so an extra popup would add an unnecessary step.

## Behavior and authorization preserved

All existing options, size ceilings, maxlength values, currency choices, settings values and API helpers remain. Preview/currency updates retain their partial payloads, an upload-limit change sends the existing three-limit payload, and explicit Login Page Save sends the existing complete draft. Video sound remains disabled for non-video media. Card updates retain the other card; bullet normalization and poster-null handling are unchanged.

Existing navigation visibility and backend authorization remain unchanged. Source inspection confirmed that settings reads require `PERMISSIONS_MANAGE`; writes additionally require protected Superadmin authority. The page continues to show backend rejection feedback for direct unauthorized access or rejected writes. No new frontend access policy was introduced.

Public login rendering and its stored configuration were not changed by this UI work. The Login Page section still edits that configuration only when an authorized user explicitly saves it. Mail/payment configuration, backend/database/env, integrations, public web components, mobile and Flutter kiosk implementations are outside this continuation.

## Edited and new files

| Status | File | Purpose |
| --- | --- | --- |
| Edited | `frontend/web/app/app/settings/page.tsx` | Scoped flat/responsive sections, shared controls, labels, pending protection and loading/error/success feedback. The only runtime file changed. |
| New | `frontend/web/app/app/settings/page.test.tsx` | Seven focused tests for exact save contracts, labelled card editing, pending protection, loading recovery and failed-draft retry. |
| New | `frontend/web/scripts/verify-settings.mjs` | Local synthetic Playwright/axe verification with no screenshots or real settings writes. |
| New | `docs/admin-ui-poc/settings-results.json` | Browser verification output. |
| New | `docs/admin-ui-poc/settings.md` | This report. |
| New | `docs/superpowers/plans/2026-11-30-settings-ui.md` | Scoped plan and completion evidence. |
| Edited | `docs/admin-ui-poc/README.md` | Links this continuation; prior reports are retained. |

Other pending files in the checkout belong to earlier approved stages and remain intact. No shared primitive, dependency, backend, database, environment or integration file was edited in this continuation.

## Verification and limits

- Baseline: **28 tests passed** across three initial Settings contract tests and the existing navigation suite. Four new behavior checks then failed for the intended missing labels, pending locks and error feedback.
- Final focused run: **32 tests passed across two suites** (seven Settings tests and 25 navigation tests).
- Frontend TypeScript, focused ESLint, formatting and isolated production build passed. The build generated all 67 pages; existing image-optimization warnings remain in unrelated components.
- Browser verification passed at 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light. The three settings sections and their controls fit without page-level horizontal overflow. Keyboard-opened dropdowns fit the viewport and expose a selected state; Escape closes without writes.
- Browser functional checks passed for exact preview/currency/upload payloads, pending locks, explicit login draft Save, card/media edits, non-video sound disabling, failed-draft retry and load/Refresh recovery. Synthetic denied Store access exposes no editable form; protected-Superadmin rejection is announced without changing the saved currency.
- Two scoped axe scans cover light/dark Settings. The retained orange-primary/white-text button contrast finding is the only exception. No whole-application WCAG certification is claimed.
- No unconfigured API calls or page errors occurred. `git diff --check` passed.

Browser reads/writes, including authentication, are intercepted synthetic responses. They do not prove live authorization, storage, public login media playback, kiosk rollout or production persistence. Backend authorization was inspected, not changed or exercised against a real database. No actual settings writes, public login changes, screenshots, deployment or server restarts were performed against the user's running application.

## Reproduce browser checks

Start an isolated local production preview, then use the existing external tools:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-settings.mjs
```

The script accepts localhost targets only. The isolated preview is stopped after verification; the user's local development servers remain untouched.

## Delivery

For a future approved deployment, rebuild the one edited runtime page with the previously pending shared admin migration. Tests, scripts and reports are development artifacts. No new production environment variable or migration is required. The isolated build with a placeholder API upstream is a verification artifact, not a production release.
