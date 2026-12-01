# Staff and Locations refinement

Implemented 2026-11-30 as the next approved admin modernization group. This reuses the scoped admin design system, public `@selfx/ui` components and the existing coss dialog/checkbox patterns. It does not introduce new UI dependencies or shared runtime component changes.

## Staff — `/app/staff`

- Full-width search by name/email. A single expandable Filters area contains role, status and the existing current/deleted/all Store account selection. Active filters are counted and Clear resets the query and filters.
- Scope and Store selectors remain explicit context controls. Platform and Store roles, permissions and API routes stay separate. Switching context clears the role filter.
- Four summary cards become compact totals. Duplicate table headings and their enclosing card frames are removed. The tables keep their columns and operational actions.
- Add Platform User, Add Store Staff and role-edit dialogs use the standard width, scrollable body and visible footer. Email and role controls have associated labels/descriptions. Shared checkbox appearance replaces native checkbox styling.
- Saving shows pending text/spinner, disables form controls and prevents dismissal. Failed saves preserve the draft and announce the error. Membership status actions show pending feedback and temporarily lock conflicting actions/context changes.
- Existing permission gates, zero-location plan lock, protected Superadmin handling, Store-only role mutation, default-role fallback, impersonation behavior and confirmation-based Store staff removal are retained.

Search and role/status filtering apply to the loaded records. The existing Store user/role fetch limit of 100 and Store selector fetch limit of 100 remain unchanged; this stage does not add backend search or pagination.

**Existing navigation boundary:** the application shell treats Staff and Locations as Store-only routes and blocks Platform accounts before the page renders. The page still contains earlier Platform staff handlers, which this UI-only continuation preserves and covers in unit tests. Browser checks preserve the shell's route denial rather than bypassing it to expose those controls. The same shell blocks Store plans with zero locations. Changing this routing policy is outside this modernization.

## Locations — `/app/locations`

- Full-width search shares a toolbar with the authorized Store selector and conditional Clear action. Repeated View plans controls and the extra page/table card frames are removed.
- Compact Store/plan/location/kiosk totals replace four cards. Loading no longer shows placeholder metric totals. Failed location reads show an alert and Refresh guidance rather than presenting a permission denial.
- Plan limits/upgrade notices and the primary-location table remain. The existing Edit link continues to the Store profile, where the previous stage modernized the editor.
- Removed the actionless Add location button. The approved product model currently derives the primary location from the Store profile; dedicated persisted branches and branch creation have not been implemented. No new Location CRUD modal or backend was invented.

## Changed and new files

| Status | File | Purpose |
| --- | --- | --- |
| Edited | `frontend/web/app/app/staff/page.tsx` | Staff appearance, toolbar/filtering, compact totals, labelled dialogs, pending feedback and existing access controls. |
| Edited | `frontend/web/app/app/locations/page.tsx` | Locations appearance, toolbar, compact totals, clear load failures and removal of the inactive Add control. |
| Edited | `docs/admin-ui-poc/README.md` | Links this continuation report. Previous report links are preserved. |
| New | `frontend/web/components/team-workspaces.test.tsx` | Store/Platform payloads, role editing, pending locks, failed drafts, read-only/protected/impersonation/plan gates, Locations search and profile edit routing. |
| New | `frontend/web/scripts/verify-team-workspaces.mjs` | No-screenshot local Playwright/axe checks with synthetic intercepted APIs. |
| New | `docs/admin-ui-poc/team-workspaces-results.json` | Browser verification output. |
| New | `docs/admin-ui-poc/staff-locations.md` | This report. |
| New | `docs/superpowers/plans/2026-11-30-staff-locations.md` | Engineering plan and completion evidence. |

Only two runtime source files are changed in this continuation. Other pending modifications in the checkout belong to the earlier approved migration stages and are preserved.

## Verification

- The new tests initially reproduced five missing UI behaviors: scoped/searchable Staff, dialog sizing/pending protection, correctly labelled email/error feedback, Platform form labels and removal of the inactive Locations action. Five existing contract/gate checks passed before implementation.
- Final test run: **51 passed, 0 failed**, across `team-workspaces.test.tsx`, `stores-page.test.tsx`, Create Store, Store Admin accounts and the separate kiosk-edit suite. The new suite contains 12 tests.
- Frontend TypeScript and focused ESLint passed.
- Isolated Next production build passed, generating all 67 pages. Existing image-optimization warnings remain in unrelated components/routes. The user's development server/build was not replaced.
- Browser verification passed at 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light. Checks cover horizontal containment, dropdown filtering, standard dialog size/scrolling/visible footer, failed draft recovery, pending save/dismissal locks, exact Store-staff add payload, deleted-only queries, refresh recovery and read-only/plan/Platform route boundaries. There were no unconfigured API calls or page errors.
- Six scoped axe scans passed except for the previously retained orange-primary/white-text button contrast finding. The palette was preserved as requested; this is not a claim of full WCAG conformance. Browser output is recorded in `team-workspaces-results.json`.
- `git diff --check` passed.

All browser API writes are synthetic interceptions. No live provisioning, invitations, role grants, Store updates or deletions are performed by the verification script. Backend enforcement, email delivery and database persistence are outside this frontend check. Screenshots are intentionally excluded; local visual approval remains with the user.

## Reproduce the browser checks

Start an isolated local preview and use the previously installed external browser tools:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-team-workspaces.mjs
```

The script accepts localhost targets only, intercepts all API calls and writes the results JSON without screenshots. It adds no application dependencies.

## Delivery

For a future approved deployment, rebuild the two edited runtime files with the already pending shared admin changes. Tests, browser scripts and reports are development artifacts. No environment edits, migrations, backend changes, push or deployment are required or performed for this continuation. Mobile, Flutter kiosk, public web, integrations and other admin page bodies are unchanged by this stage.
