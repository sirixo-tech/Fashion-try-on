# SelfX Users admin UI proof of concept

Goal: demonstrate the approved progressive hybrid coss direction on `/app/users`, preserving account, permission, membership, deletion and pagination behavior.

Architecture: retain Base UI and public `@selfx/ui` contracts. Add an opt-in React scope with semantic token overrides; forward that scope to Select/Dialog portals. Activate only in Users. Keep the existing shell and all excluded consumers unchanged. No dependencies, API/backend/schema edits, branches, commits or deployments.

## Verification and execution

- [x] Verify Python search, coss discovery, global Karpathy instructions and Superpowers runtime plugin details. Superpowers runtime exposes 14 enabled skills; automatic skills/list omits them, so relevant skills are read explicitly.
- [x] Run existing functional tests and typecheck. Baseline: 29 passed, 2 pre-existing shell tests fail on outdated impersonation-banner wording; web typecheck passes.
- [x] Capture real locally rendered Users UI with synthetic API fixtures at 1440 and 390 pixels, light/dark, and Edit dialog. No live API calls. Baseline document overflow: 1580/1440 and 634/390.
- [x] Add a browser regression assertion for document overflow and reproduce failure against the baseline before styling changes.
- [x] Implement public `AdminUiScope`, scoped CSS and portal forwarding; retain existing component structures and disabled explanations. Test scope propagation across portals and absence outside the scope.
- [x] Refine Users presentation only: flat toolbar/table, responsive pagination, explicit table name and loading semantics. Search stays visible; Status/Role/Store use one Collapsible with count/Clear. Store search and incremental loading stay inside a single dropdown. Remove Access and Deletion filters per approved feedback; retain deletion history and current-user list semantics. Preserve security gates and the initiating Edit button as Base UI's explicit return-focus target.
- [x] Capture after screenshots and verify search, real Base UI Select keyboard interaction, Next/Previous/page-size reset, Edit/save payload, protected/read-only actions, deletion confirmation without real mutations, Escape/focus restoration, mobile containment and dark mode. Verify excluded public routes produce identical screenshots and no admin scope.
- [x] Run targeted tests, typechecks, lint, production web build and diff checks. Document known failures and limits; stop for visual approval.
- [x] Verify the approved filter/layout refinement with 51 focused tests, typechecks, lint, responsive/browser interactions, expanded-filter accessibility and excluded-interface comparisons. Retain the previous build result as historical evidence; leave the active development server running.
- [x] Consolidate Status/Role/Store under one Filters button and replace the list's Store picker with a searchable popup. Verify all 53 focused tests serially, typechecks/lint, remote search and later Store pages, retry, keyboard selection/focus return, popup accessibility, responsive screenshots and excluded-interface comparisons. Keep the editor picker unchanged.
- [x] Finish the five-column Users table with Platform labels and correctly paired multi-Store roles; retain one account/action set and the existing non-deleted query. Refine history empty/single/multiple-page states and sentence-case headers. Verify 58 focused tests, typechecks, lint and browser checks with `--no-screenshots`; confirm no PNGs changed. Stop for local visual approval before Activity/backend work.

Completion evidence and the approval checkpoint are recorded in README.md. The stylesheet is exported as `@selfx/ui/admin.css` and imported only by the Users route. Rendered control-border contrast is checked explicitly because the existing global border rule takes precedence over utility-layer colors.

## Design decisions

Preserve Manrope headings, Inter body and SelfX #FF7119 identity. Use flat page layouts, cards only where grouping benefits the content, restrained control radii/borders/shadows and no decorative motion. Use a darker orange action tone for white-text contrast, with the original orange retained as brand identity. Keep one Search toolbar and reveal Status/Role/Store together on demand. Keep server-owned filtering/pagination; do not introduce client sorting or new business features. Preserve native table semantics and horizontal table scrolling on small screens.

UI/UX Pro Max searches verified working with Python 3.12.10. `enterprise dashboard minimal` returns a suitable Minimalism & Swiss Style recommendation; ignore its marketing-page structure and gold palette. Preserve approved SelfX branding/fonts. Focus guidance verifies visible focus and avoiding focus obstruction.

coss reference: `106c20b698cad8f7a3f549fd55747a641c8cfd40`, official table/button primitives and `p-table-7`. Selectively adapt visual/composition patterns; do not replace contracts or install the complete preset. See SOURCES.md for license/provenance.

Remaining roadmap after approval: expand scoped foundation to other admin routes, reconcile dashboard/Capitalio styling, then forms, overlays/feedback, navigation, tables/filters and remaining platform/store screens, with responsive/accessibility and regression checks per group. Preserve the approved exclusions throughout.
