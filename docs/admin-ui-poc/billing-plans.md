# Billing and Store plans refinement

Implemented 2026-11-30 within the approved admin modernization. Uses the existing public `@selfx/ui` boundary and scoped coss adaptations. Preserves green dropdown selection/hover and orange primary/current secondary actions. No screenshots are generated.

## What changed

- **Usage & Billing (`/app/billing`):** full-width, flat date/Store toolbar; simpler current-plan, balance, credit-history and available-plan sections. Summary totals and individual plan offers retain useful grouping. Tables have accessible names, initial loading and unavailable billing are explicit, and Refresh is disabled while loading.
- **Store purchase confirmation:** standard-width dialog, one scrolling body and visible footer. Terms acceptance remains mandatory. Processing shows a spinner and locks terms, close, Escape/backdrop dismissal and Cancel until the request finishes. Existing controls remain mounted during billing refreshes so an active purchase confirmation is preserved.
- **Platform Plans (`/app/platform/pricing`):** full-width plan-name/code search with one status selector and conditional Clear. Comparison cards remain; nested metric/channel/feature card frames are simplified. Feature lists use standard scrolling dialogs and Archive/Reactivate confirmations use compact dialogs. Initial failure is distinguished from an empty list.
- **Plan Add/Edit:** responsive section navigation, form and preview. Laptop widths no longer force three narrow columns; smaller viewports stack. Preview framing is quieter, section heading levels are explicit, and the navigation has an accessible name. Save shows pending feedback and disables form changes while submitting.

The browser accessibility checks identified a skipped heading level and complementary landmarks nested inside the editor form. The editor now has level-two section headings and ordinary layout containers around its named navigation and preview. No shared component contract was changed.

## Preserved behavior

Amount/date formatting, pricing calculations and normalization, fixed billing mode on Edit, Starter/trial restrictions, plan currencies, feature/channel/kiosk limits, permissions and Store usage scope remain. Plan-selection hooks, stable versioned request IDs, terms payload, stale-response guards, polling, verified payment status handling, QR/checkout links and Shopify billing ownership remain intact.

No backend, database, environment, provider configuration, integration implementation, Mobile Plans, public web, mobile or Flutter kiosk files were changed in this continuation. No dependencies, branches, commits, deployment or real payment operations were introduced.

## Edited and new files

| Status | File | Purpose |
| --- | --- | --- |
| Edited | `frontend/web/app/app/billing/page.tsx` | Scoped flat billing layout, toolbar, semantic statuses, table names and loading feedback. |
| Edited | `frontend/web/app/app/platform/pricing/page.tsx` | Plan search/filter, simpler comparison cards, sized dialogs and unavailable feedback. |
| Edited | `frontend/web/components/pricing-plan-editor.tsx` | Responsive form/navigation/preview, accessible section hierarchy and pending controls. |
| Edited | `frontend/web/components/store-plan-selection.tsx` | Standard scrolling purchase dialog and pending dismissal/input protection; hooks unchanged. |
| Edited | `frontend/web/app/app/billing/page.test.tsx` | Admin scope check alongside existing Store/Platform usage isolation tests. |
| Edited | `frontend/web/components/pricing-plan-editor.test.tsx` | Scope/navigation/heading assertions alongside exact PAYG payload verification. |
| Edited | `frontend/web/components/store-plan-selection.test.tsx` | Dialog sizing and pending protection alongside existing terms, Shopify and stale-response tests. |
| New | `frontend/web/components/pricing-page.test.tsx` | Plan search/status/Clear and Store-only access denial. |
| New | `frontend/web/scripts/verify-billing-plans.mjs` | Local synthetic responsive, accessibility and billing interaction verification. |
| New | `docs/admin-ui-poc/billing-plans-results.json` | Browser verification results. |
| New | `docs/admin-ui-poc/billing-plans.md` | This report. |
| New | `docs/superpowers/plans/2026-11-30-billing-plans-ui.md` | Scoped implementation and verification plan. |
| Edited | `docs/admin-ui-poc/README.md` | Links this continuation; previous stage reports are retained. |

Runtime changes are limited to four existing frontend files. Other pending files belong to earlier approved stages and remain intact.

## Verification

- Baseline: 11 focused tests passed. New UI regressions reproduced missing scope/search/navigation/dialog protection before implementation.
- Final: **14 tests passed across five suites**, covering billing scope, postpaid display/large amount precision, editor PAYG payload, plan search/access and Store purchase controls.
- Frontend TypeScript, focused ESLint, formatting checks and isolated production build passed. All 67 pages generated; image-optimization warnings remain in unrelated components.
- Browser checks cover 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light. Billing, Plans and the editor have no page-level horizontal overflow; standard purchase/feature dialogs fit with visible footers.
- Functional checks cover mandatory terms, pending dismissal, exact versioned purchase payload, simulated payment-status/balance refresh, Store-scoped usage queries, Platform Store selection, search/Clear, compact archiving, PAYG creation with the existing minor-unit payload, fixed billing mode on Edit, view-only controls and Shopify routing without PhonePe creation.
- Eight scoped axe scans cover Billing, purchase confirmation, Plans and editor in light/dark. The retained orange-primary/white-text contrast finding is the only accepted exception; this is not whole-application WCAG certification.
- `git diff --check` passed. Runtime diff review confirms no financial hook, API payload or amount helper changes beyond pending UI protection.

All browser API reads/writes are intercepted fixtures, including authentication and payment responses. These checks do not prove live PhonePe/Shopify checkout, financial settlement, database persistence or production configuration. No real external checkout was opened.

## Reproduce browser checks

Run an isolated local production preview, then use the existing external development tooling:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-billing-plans.mjs
```

The script permits localhost targets only and generates no screenshots.

## Delivery

For a future approved release, rebuild the four edited runtime files with the previously pending shared admin migration. Tests, scripts and reports are development artifacts. No production environment edits or migrations are required for this UI continuation. The isolated placeholder-upstream build is a verification artifact, not a production release.
