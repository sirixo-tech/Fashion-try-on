# Store details and forms refinement

Completed 2026-11-30. This continues the approved admin modernization after the shared shell, Roles, Permissions and Store directory. It reuses the existing scoped admin appearance and public `@selfx/ui` components. No application dependency was added.

## User-visible changes

- `/app/stores/[storeId]`: cleaner metric rows, plan usage and profile/settings sections with fewer nested card frames. Kiosk/profile sections stack until there is sufficient width for both. Initial loading uses skeletons; failed loading offers Retry without fabricated statistics. A failed refresh retains the current Store and reports the error.
- `/app/stores/create`: approved admin controls, consistent spacing, wrapping plan tabs and pending creation feedback. The three onboarding sections and useful read-only summary remain. The summary moves below the form on narrow screens.
- Edit Store uses the standard dialog width, kiosk pairing uses compact, configuration uses wide, and deactivation uses compact. Dialog bodies scroll independently while actions remain visible. Existing scoped motion, reduced-motion support and colors are inherited from the shared components.
- Save/pair actions show pending text and a spinner; related dismissal and inputs are disabled during pending requests. Configuration dismissal is also blocked while a presentation upload is in progress.
- Existing permissions, plan terms, API routes/payloads, Store Admin account controls, configuration/upload handling and Store actions are retained. The existing captured-garment-preview checkbox now has an accessible name.

## Edited files in this stage

| File | Change |
| --- | --- |
| `frontend/web/app/app/stores/[storeId]/page.tsx` | Scoped admin appearance, detail layout and loading/retry states, accessible preview control, related dialog sizing/body/footer/pending feedback. |
| `frontend/web/app/app/stores/create/page.tsx` | Scoped appearance, explanatory header and pending creation feedback. |
| `frontend/web/app/app/stores/create/store-setup.module.css` | Consistent spacing, wrapped plan tabs; shared admin input/label styles replace route-specific control overrides. |
| `frontend/web/components/stores-page.test.tsx` | Loading/error, dialog-size, pending-pairing and failed-edit recovery coverage; exact payload checks. Earlier directory test changes are retained. |
| `frontend/web/app/app/stores/create/page.test.tsx` | Confirms the onboarding summary is inside the admin scope; existing onboarding validation/security checks are retained. |
| `docs/admin-ui-poc/README.md` | Links this report. Earlier report changes are retained. |

## New files in this stage

| File | Purpose |
| --- | --- |
| `frontend/web/scripts/verify-store-details.mjs` | Local-only, no-screenshot Playwright/axe verification using intercepted synthetic APIs. Requires externally installed browser tools; adds no application dependencies. |
| `docs/admin-ui-poc/store-details-results.json` | Browser verification results. |
| `docs/admin-ui-poc/store-details-forms.md` | This implementation and verification report. |
| `docs/superpowers/plans/2026-11-30-store-details-forms.md` | Engineering plan and completion evidence. |

These are the changes for this continuation. Other pending files in the checkout belong to the preceding approved shell/workspace stage.

## Verification

- Baseline: 35 tests passed across Store management, creation, Store Admin accounts and the separate kiosk-edit consumer.
- Final: **39 tests passed, 0 failed**, across those four existing suites. New cases cover initial loading without false metrics, retry, pending pairing/dismissal, and failed edit/draft retention. Existing onboarding tests preserve exact creation payloads, permission gates, actual plan terms, password handling and duplicate-submit protection.
- Frontend TypeScript and focused ESLint: passed.
- Isolated Next production build: passed; all 67 pages generated. Existing image-optimization warnings remain in unrelated components/routes. The user's development build/server was not replaced.
- Browser: details, creation and all three dialog sizes passed at 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light. Checks cover page/dialog horizontal containment, dialog height, visible footer actions, scrollable panels and absence of page errors/unconfigured API calls.
- Browser functional checks: initial loading, unavailable/retry, no-kiosk empty state, failed Store edit retaining its draft, exact Edit/Create payloads and read-only management actions hidden.
- Ten scoped axe scans passed apart from the previously retained orange-primary/white-text contrast finding. That branding exception remains; this is not a claim of full WCAG conformance.
- `git diff --check`: passed.

No screenshots were generated. All browser API writes were synthetic interceptions. Live Store provisioning, media transfer, physical kiosk pairing and backend authorization enforcement were not exercised by this UI verification. Existing unit tests cover related client integration contracts.

## Reproduce browser checks

Use an isolated local preview and the already installed external browser tools:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-store-details.mjs
```

The script accepts localhost targets only and intercepts all API calls. It writes the browser results JSON, not screenshots.

## Delivery boundary

For a future approved deployment, rebuild the three edited runtime source files together with the already pending shared admin migration. The verification scripts/tests/reports are development artifacts. No environment edits, database migrations, backend changes or deployment are required or performed for this stage. Staff/Locations and other application sections remain later work.
