# Billing and Store plan UI refinement

Continue the approved admin migration inline using the existing public `@selfx/ui` boundary and coss/UI UX guidance. No agents, branches, commits, deployment, environment/database/backend changes or dependencies.

1. Verify Billing, Store plan-selection, pricing editor and postpaid calculation tests. Add focused regressions for scoped appearance/search, responsive editor navigation and pending confirmation protection.
2. Update `/app/billing`: flat toolbar and billing sections, clearly labelled usage/ledger tables and honest loading/unavailable feedback. Retain meaningful plan comparison cards and postpaid summary. Preserve amount/date formatting, API calls, request ownership, permissions, selection/polling and billing logic.
3. Update `/app/platform/pricing` and the shared Store pricing editor: full-width plan search with the single status filter, simpler nested card sections, standard scrolling feature dialog and compact lifecycle confirmations; responsive form/sidebar/preview and saving locks. Preserve all pricing mode, amount, currency, trial, entitlement and create/update contracts.
4. Refine `store-plan-selection.tsx` UI only: standard scrolling purchase confirmation, explicit pending state and dismissal/input locks. Keep mandatory terms, stable request ids, Shopify approval links, PhonePe actions/statuses, usage billing and stale-response guards untouched. This component is currently used only by Billing.
5. Verify tests, types/lint, isolated production build and local synthetic Playwright light/dark/responsive interactions without screenshots or real payments. Record changed/new files and material limits.

Exclude Mobile Plans, payment-provider configuration, public storefronts, mobile/Flutter kiosk, integration implementations, and new invoice/payment features. Existing pending work remains intact.

## Completed verification

All five steps completed. The final focused run passed 14 tests across five suites. Frontend TypeScript, focused lint/format checks and the isolated production build passed (67 generated pages). Browser verification passed seven viewport/theme combinations and the synthetic purchase/status, usage scope, search/archive/create, view-only and Shopify cases. Eight scoped accessibility scans retain only the previously approved orange/white primary-button contrast exception.

Browser verification also exposed editor heading hierarchy and nested complementary landmarks; these were corrected within the editor. No payment logic or backend changes were needed. The isolated preview was stopped after verification; the user's local servers were left untouched.

See `docs/admin-ui-poc/billing-plans.md` for the edited/new file mapping, evidence, reproduction and limits, and `billing-plans-results.json` for browser results. No screenshots or real payments were created.
