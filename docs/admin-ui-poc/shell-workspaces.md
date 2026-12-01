# Admin shell, Roles, Permissions and Stores

This continues the user-approved migration after the Users/Activity modal checkpoint. The work is limited to authenticated web administration, using the existing coss adaptation and public `@selfx/ui` components.

## What changed and where

| Area | Edited runtime files | Result |
| --- | --- | --- |
| Authenticated entry | `frontend/web/app/app/layout.tsx`, `frontend/web/components/authenticated-shell.tsx` | Load scoped admin styles for authenticated routes and select the shared admin shell appearance. Navigation permission resolution and impersonation controls are retained. |
| Shared shell | `packages/ui/src/selfx/app-shell.tsx`, `app-sidebar.tsx`, `app-header.tsx` | Consistent sidebar spacing, a 17rem expanded/4.5rem collapsed desktop width, branded mobile header, explicit mobile close control and a skip-to-content link. Clicking a collapsed navigation group expands it; active groups follow route changes. Account/theme/logout behavior and the Dashboard switch remain intact. Dashboard content retains its Capitalio appearance tokens. |
| Scope and portals | `packages/ui/src/theme/admin-ui-scope.tsx`, `packages/ui/src/components/dropdown-menu.tsx`, `sheet.tsx` | Scope shell chrome separately from page children, and retain scope in portalled account menus and the existing mobile navigation panel. Unmigrated page bodies and public consumers are not opted in. The existing Sheet implementation is retained for compatibility; no new drawer toolkit is installed. |
| Roles | `frontend/web/components/roles-workspace.tsx` | Flatten outer cards into a responsive role registry/editor layout, retain a clear selected role, simplify nested permission framing, keep sensitive actions grouped and preserve every editing/protection rule. Group checkbox names now identify the module. Encoded group IDs fix broken accessible label references when names contain spaces. |
| Permissions | `frontend/web/app/app/permissions/page.tsx` | Full-width named search, one Filters disclosure for Module/Action, an active-filter count and Clear. Remove the duplicate Global Permissions heading. Registry remains read-only, with all search/filter and loading/error/empty behavior retained. |
| Stores | `frontend/web/app/app/stores/page.tsx` | Keep Store summary cards, simplify borders/plan framing, align footers, allow two lines for Store names and remove the redundant Store directory heading. Keep full-width search/status and all existing Store actions/pagination. View-as, permanent deletion and other confirmations are compact; plan comparison uses standard width with a scrolling body. |
| Shared confirmation option | `packages/ui/src/selfx/confirm-dialog.tsx` | Add an optional size property, used by Store confirmations; existing callers keep their defaults. |
| Appearance | `packages/ui/src/styles/admin-ui.css` | Scoped chrome, menu, role-workspace and Store-card refinements. Preserve orange primary/secondary-button colors, green dropdown states, focus visibility and reduced motion. |
| Attribution | `packages/ui/THIRD_PARTY_NOTICES.md` | Record the menu reference at the existing pinned coss revision. |

No new runtime source file, application dependency, environment variable, migration, backend API or database change is introduced. Public/customer/kiosk pages, Flutter apps and integration implementations are not edited.

## New files

- `frontend/web/components/permissions-page.test.tsx` — search/disclosure/clear and request failure regression checks.
- `frontend/web/scripts/verify-admin-workspaces.mjs` — isolated Playwright/axe checks with intercepted synthetic APIs; no screenshots or real account mutations.
- `docs/superpowers/plans/2026-11-30-admin-shell-roles-stores.md` — implementation/verification plan.
- This report and `workspaces-results.json` — final browser evidence.

Existing tests updated: `shell.test.tsx`, `authenticated-shell.test.tsx`, `roles-workspace.test.tsx` and `stores-page.test.tsx`. Security assertions and exact API-payload checks are retained. Fifteen failures existed in the initial 44-test baseline: older banner/action wording, inaccurate Store archive/purge fixtures, and role expectations predating grouped controls. Fixtures/selectors now describe the current application; broken group label IDs were corrected in the UI itself.

## Validation

The regression selection passes 102 tests across nine files covering shell, Roles, Stores, Permissions, Users, Activity, scope and navigation access. UI/web TypeScript checks, targeted ESLint, diff checks and the isolated 67-page production build pass. Existing unrelated image-element build warnings and the requested orange/white primary-button contrast finding remain.

Browser verification passed in seven light/dark profiles at 375/390/768/1024/1440/1920px: searches, optional filters, grouped role saves/dependencies, stale-save drafts, Store modal sizing, collapsed navigation, mobile dismissal and account-menu keyboard focus. Eight scoped axe scans found no new violations; the explicitly retained orange/white button palette remains below normal-text contrast requirements. A test selector was narrowed to the application alert so Next's route announcer is not mistaken for a failed-save message.

Excluded `/login`, `/kiosk`, `/try-on/commerce` and invalid upload states contain no admin scope. Injecting the retained stylesheet leaves sampled body/control background, text, font-size and border styles unchanged. These are focused checks of unavailable/unauthenticated states, not full customer capture or authenticated integration certification.

All requests use synthetic fixtures; live backend mutation integration and production deployment are not claimed. No screenshots were generated. The temporary port-3014 preview is stopped after verification; the user's local API and development server are left running. Browser evidence is in `workspaces-results.json`; reproduce with the existing external Playwright/axe tools and `node frontend/web/scripts/verify-admin-workspaces.mjs` against a localhost build.
