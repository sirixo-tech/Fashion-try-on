# Admin shell, Roles, Permissions and Stores implementation plan

**Goal:** Continue the approved coss admin migration with consistent navigation and focused workspace layouts, preserving existing behavior.

**Architecture:** Opt in the shared shell chrome separately from its page children. Opt in only Roles, Permissions and the Store directory to the existing admin design system. Reuse public `@selfx/ui` components, existing API clients and pinned coss references.

**Constraints:** No backend, database, environment, mobile, Flutter kiosk, public web or integration implementation changes. Preserve the dashboard switch, permission-filtered navigation, impersonation banner, role protections/delegation, Store actions and pagination. No dependencies, agents, branches, commits or deployment. No screenshots requested.

1. Refine shared shell chrome and account-menu portal scoping. Verify collapsed navigation, grouped routes, mobile dismissal, theme/account/logout and that child pages do not inherit the admin scope. Reconcile dashboard/default shell appearance without replacing dashboard content.
2. Flatten Roles registry/permission editor framing and retain grouped controls, protected/read-only states and exact mutation payloads. Simplify Permissions to a full-width labelled search with one filter disclosure; retain all filtering. Verify searches, filters, role switching, protected grants and save/error behavior.
3. Refine Store directory cards and full-width toolbar, remove duplicate directory heading, and adapt existing Store popups to appropriate sizes. Retain all Store, plan and impersonation actions. Verify current APIs/payloads, responsive containment, keyboard behavior, scoped accessibility, type checks, lint and isolated production build. Record pre-existing test failures separately from regressions and provide a file-by-file report.

Baseline: initial focused run has 29 passes and 15 failures before source changes. Two shell failures expect outdated impersonation banner wording. Roles tests still target individual permission labels while the current implementation groups routine access. Store tests include obsolete action labels/visibility assumptions. Investigate and retain meaningful assertions rather than changing business behavior to satisfy stale tests.

Completed: all three implementation steps, 102 focused regression tests, UI/web type checks, targeted lint, isolated production build and light/dark/responsive browser checks. Group checkbox label IDs with spaces were corrected, with delegation/required-permission assertions retained. Eight scoped axe scans retain only the existing orange/white palette finding. Four excluded public states retain their sampled styles when admin CSS is injected. See `docs/admin-ui-poc/shell-workspaces.md` for file ownership and evidence.
