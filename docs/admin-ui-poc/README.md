# SelfX Users proof of concept — review checkpoint

The approved Option B proof of concept is implemented on `/app/users`. Stop here for visual approval before extending it to other admin screens.

## Local visual review and historical screenshots

Review the current UI locally at `/app/users`, including Deletion history. Per the user's instruction, the latest five-column table and history-modal refinements do not generate or update screenshots. The existing captures below are historical and show earlier iterations. All captured accounts are synthetic fixtures.

| View | Before | After |
| --- | --- | --- |
| Desktop, light | [Screenshot](before/desktop-light.png) | [Screenshot](after/desktop-light.png) |
| Desktop, dark | [Screenshot](before/desktop-dark.png) | [Screenshot](after/desktop-dark.png) |
| Mobile, light | [Screenshot](before/mobile-light.png) | [Screenshot](after/mobile-light.png) |
| Edit dialog | [Screenshot](before/edit-dialog.png) | [Screenshot](after/edit-dialog-light.png) |

Additional captures: [dark dialog](after/edit-dialog-dark.png), [mobile dialog](after/edit-dialog-mobile.png), [mobile dark](after/mobile-dark.png), [375px](after/small-mobile-light.png), [768px](after/tablet-light.png), [1024px](after/small-desktop-light.png).

The earlier card-based PoC is preserved for comparison: [desktop before](refinement-before/desktop-light.png), [dark before](refinement-before/desktop-dark.png), [mobile before](refinement-before/mobile-light.png). Compare with the current after images above. Filters: [desktop expanded](after/desktop-filters-expanded.png), [mobile expanded](after/mobile-filters-expanded.png), [searchable Store dropdown](after/store-filter-dropdown.png).

## Implemented design

- Opt-in `AdminUiScope` in the public `@selfx/ui` API, enabled only for the Users route. The separate `@selfx/ui/admin.css` export is imported by that route; the global stylesheet remains unchanged.
- Flat toolbar and table with simple row separators, consistent control spacing, sentence-case table headings and contained table scrolling with responsive pagination. Filter/table card wrappers and the repeated Users heading are removed.
- The table has five columns: User details, Store, Role, Joined and Actions. Platform access displays as Platform. Native row spans keep each Store paired with its roles while showing account details/date/actions only once per user. Status stays in Filters and Edit, rather than occupying a table column.
- The existing `deleted: "active"` list query remains; the backend resolves that to non-deleted accounts, including disabled/suspended accounts when no status filter is selected. Deleted identity snapshots are shown in Deletion history.
- Deletion history uses a compact empty message without empty table headings. Nonempty history keeps sentence-case headings and its existing identity snapshots. Navigation appears only for multiple pages; loading and request errors remain distinct from an empty history.
- Search fills the toolbar beside one Filters button. Status, Role and Store sit inside that disclosure, with a combined active count and Clear action. Closing it preserves selections. The overlapping Access control and main-list Deletion filter are removed; Deletion history remains available and the main query requests current users.
- Store uses one searchable dropdown. Remote search, loading, empty/error feedback, retry and incremental loading are contained in its popup. There are no Previous/Next Store controls or separate Store search field on the page. Users-table pagination remains below the table. The existing editor Store picker is unchanged.
- Manrope headings, Inter body text and SelfX orange identity retained. The latest color-only refinement restores the original orange primary-button palette, existing secondary-button colors and green dropdown selection/hover states. Page/popup backgrounds, typography, spacing, focus treatments and layout remain unchanged.
- React context forwards the opt-in appearance to Select popups and Dialog popup/backdrop portals. Existing component APIs, sizes, Base UI behaviors and disabled tooltip contracts are retained.
- Named user table with loading semantics. Retained filters use the existing server queries and reset pagination; edit, membership, deletion and permission gates remain intact.
- Edit dismissal returns focus to the initiating button. The original asynchronous detail-loading step disabled that button before the dialog opened, so Base UI could not infer the return target reliably.

| Token role | Light | Dark |
| --- | --- | --- |
| Page | `#FAFAFA` | `#171719` |
| Surface | `#FFFFFF` | `#202023` |
| Primary text | `#202024` | `#F4F4F5` |
| Secondary text | `#62626B` | `#B3B3BD` |
| Input boundary | `#8F8F99` | `#73737F` |
| Primary button fill / text | `#FF7119` / white | `#FF7119` / white |
| Brand identity | `#FF7119` | `#FF7119` |

The control-border check uses browser-rendered border/background colors. Checking token values alone missed the existing global `* { border-color: var(--border) }` rule; scoped control/state rules correct its effect without changing the global rule.

## Verification

| Check | Result |
| --- | --- |
| Pre-change selected tests | 29 passed; 2 pre-existing shell wording failures |
| Users, portal scope, tooltip, shared shell and customer-upload selection | 58 passed across 5 files with `--maxWorkers=1`; includes Store/role pairing, single action set, non-deleted listing and empty/single/multiple-page history |
| Earlier wider selection including authenticated-shell tests | 62 passed; same 2 pre-existing failures |
| Web and shared UI TypeScript checks | Passed |
| Targeted ESLint | Passed, no warnings |
| Production `npm run build:web` | Passed for the preceding PoC; not rerun for this refinement while the existing development server uses the same output directory |
| Browser interactions | Passed, using intercepted synthetic API responses |
| Responsive document width | No overflow at 375, 390, 768, 1024, 1440 or 1920px |
| axe scans of scoped page and desktop dialogs | Page/dropdown scans pass; enabled original orange/white primary button has the known contrast finding recorded in results |
| Primary action text contrast | 2.75:1 with the explicitly restored existing palette; below 4.5:1 for normal text |
| Secondary text contrast on control surfaces | 6.04:1 light; 7.82:1 dark |
| Rendered input boundary contrast | 3.20:1 light; 3.47:1 dark |

The two baseline failures are in `components/authenticated-shell.test.tsx`: “hides platform mobile analytics during Store impersonation” and “uses the target Store permissions during controlled impersonation”. They expect `Impersonating Store:` while the existing component displays `You are impersonating · …`. Neither that component nor its tests were modified.

One concurrent run of the focused suite while browser/type checks were active exceeded the filter test's five-second timeout (52 passed, 1 timed out). The full focused suite passes serially without increasing test timeouts.

The build emits image-element warnings in untouched `looks-share-page-client.tsx`, `store-try-on-usage.tsx`, `try-on-lab-client.tsx` and `web-kiosk-client.tsx`.

Browser checks cover the single filter group, absence of page-level Store pagination/search, retained selections after closing/reopening, combined server query parameters and clearing, remote Store search/empty results/later pages, Store keyboard selection and Escape/focus return, collapsed/expanded responsive containment, user search and empty results, real Select keyboard selection and Escape, protected accounts, read-only controls, Users Next/Previous navigation, page-size reset, unchanged save payload/version/membership behavior, blank optional password omission, failed-save password clearing, deletion email confirmation and retained error dialog, deletion history, Edit Escape focus restoration and the mobile dialog footer. Expanded desktop filters and the Store popup also pass scoped axe scans. All API requests are intercepted; no real accounts were mutated.

Machine-readable evidence: [Users results](after/results.json), [baseline results](before/results.json), [isolation results](isolation/results.json).

Browser assertions verify toolbar edges, aligned expanded controls and Store choices from a later API page. The earlier toolbar-width assertion was reproduced failing before correction. Status now participates in the combined filter count and Clear action. The Store dropdown queries the existing API; no backend contract changes are required.

The latest browser run uses `after --no-screenshots`, retaining interaction, responsive containment and accessibility checks without capturing images. Existing PNG timestamps are checked before and after the run. Prior excluded-page pixel comparisons below are historical; the latest focused regression selection still includes shared shell and customer-upload consumers.

The final color request changes only the scoped stylesheet's button palette and dropdown item states. Button palette variables are local to buttons, so other semantic colors and input/popup/page surfaces are unchanged. Selected and highlighted items use the existing light/dark green colors in both Select and searchable Store popups. The screenshot harness now opens an unsaved synthetic edit to show an enabled primary action, measures its actual rendered colors and records the existing orange/white contrast issue. It accepts only that exact original primary-button finding; all other axe findings remain failures.

## Excluded interfaces and limits

Fresh `/login`, `/kiosk`, `/try-on/commerce` and `/upload/invalid-visual-fixture` states load zero admin rules and contain no admin scope. Injecting the stylesheet to simulate retention during client navigation produces pixel-identical PNGs compared with removing it. Paired captures are in `isolation/`.

Those comparisons cover unauthenticated/missing-capability states, not every authenticated customer/camera workflow. Browser verification used isolated Chrome and synthetic backend responses; live backend integration, Safari/Firefox and formal whole-application accessibility certification were not performed. The unmodified shell and remaining admin screens still need their approved later migration phases.

No mobile, Flutter kiosk, public-page implementation, integration, backend or database source was modified. No project dependency versions, lockfile, environment files, migrations, branches, commits, pushes or deployments were changed/created.

## Skill verification

- Superpowers 6.3.0: Codex runtime plugin details expose all 14 skills as enabled. The automatic `skills/list` catalog still omits them; the relevant planning, execution, TDD and verification instructions were loaded directly. No duplicate installation was performed.
- UI/UX Pro Max: installed skill available; Python 3.12.10 successfully ran design-system and focused accessibility searches. Recommendations were filtered through approved SelfX branding and project architecture.
- Official coss skill: available; reference source pinned to `106c20b698cad8f7a3f549fd55747a641c8cfd40`. This stage adapts table/button visual patterns and portal composition rather than replacing complete primitive implementations. See [sources](SOURCES.md) and [MIT notice](../../packages/ui/THIRD_PARTY_NOTICES.md).
- Global AGENTS.md: read and followed, including Think Before Coding, Simplicity First, Surgical Changes and Goal-Driven Execution, plus the integrated workflow. No global reinstallation/configuration changes were made during this PoC.

## Files and deployment scope

Edited runtime files:

- `frontend/web/app/app/users/page.tsx`
- `frontend/web/components/users-page.tsx`
- `frontend/web/components/user-editor.tsx`
- `frontend/web/components/user-deletion-history.tsx`
- `packages/ui/package.json` — CSS export only
- `packages/ui/src/index.ts`
- `packages/ui/src/components/button.tsx`
- `packages/ui/src/components/dialog.tsx`
- `packages/ui/src/components/select-menu.tsx`
- `packages/ui/src/components/table.tsx`
- `packages/ui/src/selfx/status-badge.tsx`

New runtime files: `packages/ui/src/theme/admin-ui-scope.tsx`, `packages/ui/src/styles/admin-ui.css`, `packages/ui/src/components/search-select.tsx` and `frontend/web/components/user-store-filter.tsx`. Edited verification file: `frontend/web/components/users-page.test.tsx`. New verification files: `frontend/web/components/admin-ui-scope.test.tsx`, `frontend/web/scripts/verify-users-ui.mjs` and `frontend/web/scripts/verify-admin-ui-isolation.mjs`. The package notice and this directory contain attribution, planning, screenshots and evidence.

The filter refinement adds a focused remote `SearchSelect` through public `@selfx/ui` and a Users-specific Store-query component. It edits the Users component, scoped stylesheet, UI exports, Users test, browser verification script and review documents/screenshots. No dependency was added. Cards remain available for content that benefits from grouping; they are not the default page structure.

The latest refinement edits the existing Users page, history modal, one table-cell CSS selector, Users tests and verification/report files. It adds no runtime files. Activity remains outside this Users approval checkpoint; no audit backend/API work has started.

For a future deployment after approval, include the edited/new frontend and UI source plus the UI package manifest and attribution notice, and rebuild normally using the existing production environment. No new production environment variable or migration is required. The local validation build used the process-only placeholder upstream `https://api-build.invalid`; its `.next` output is a test artifact, not an uploadable production release.

## Reproduce the browser checks

Start the web app locally on port 3002. The browser scripts require Playwright and axe in an external tools directory; they add no application dependencies. This run used `playwright@1.58.2` and `@axe-core/playwright@4.11.1`.

```powershell
$toolsDir = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools'
npm install --prefix $toolsDir --no-save --package-lock=false --ignore-scripts playwright@1.58.2 @axe-core/playwright@4.11.1
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $toolsDir 'node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $toolsDir 'node_modules/@axe-core/playwright'
node frontend/web/scripts/verify-users-ui.mjs after
node frontend/web/scripts/verify-admin-ui-isolation.mjs
```

The scripts accept only localhost targets. Preserve the original `before/` captures; running “before” against modified source would overwrite the baseline incorrectly.

For the current no-screenshot workflow, run `node frontend/web/scripts/verify-users-ui.mjs after --no-screenshots`. Do not run the image-based isolation script when screenshot generation is excluded.

## Roadmap after visual approval

The approved compact Settings and web-admin kiosk continuation is documented in [Settings density and kiosks](kiosks-settings-density.md), including bounded controls, pairing/configuration dialogs, changed files and no-screenshot verification.

The approved Settings continuation is documented in [Settings](settings.md), including the three flat configuration sections, preserved save contracts, changed files and no-screenshot verification.

The approved Usage & Billing and Store Plans continuation is documented in [Billing and Store plans](billing-plans.md), including responsive forms, purchase protection, changed files and no-screenshot verification.

The approved Garments/Jewellery catalog and editor continuation is documented in [Products and catalog](product-catalog.md), including the nested Add/Edit routing fix, changed files and verification.

The approved Staff and Locations continuation is documented in [Staff and Locations](staff-locations.md), including the inactive Location creation control, changed files, retained functional boundaries and verification.

The approved Store details and Add/Edit Store continuation is documented in [Store details and forms](store-details-forms.md), including dialog sizing, changed files and verification. It uses the current no-screenshot workflow.

The approved shared shell, Roles, Permissions and Store directory migration is now documented in [shell and workspaces](shell-workspaces.md), including the full changed-file list and verification. Remaining application sections retain their existing page bodies.

The subsequent approved Users/Activity modal sizing refinement is documented in [modal sizing](modal-sizing.md). Its verification supersedes the earlier dialog layout results above; the remaining shell/page migration roadmap is unchanged.

1. Confirm Users density, surfaces, action color and responsive table treatment. Keep this approval checkpoint before expanding scope.
2. Apply the approved scope to the authenticated shell and reconcile Capitalio/default dashboard surfaces. Extend portal support to the other overlay families before activating their new appearance.
3. Migrate remaining reusable forms, validation/feedback, controls and overlays through public `@selfx/ui` contracts; retain provider/business-specific behavior.
4. Move through Users/staff/roles/permissions, Stores, products/catalog, billing/subscriptions/credits, settings, web-admin device management and remaining authenticated screens in reviewed groups.
5. Capture baseline/after views and run functional, responsive, accessibility and excluded-consumer checks for each group. Finish with application-wide regression review and remove only obsolete styling created by the migration.

This remains the approved progressive hybrid migration. No later application-wide phase has started.
