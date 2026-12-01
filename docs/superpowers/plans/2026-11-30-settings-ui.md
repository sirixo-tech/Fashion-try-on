# Settings admin UI refinement

**Goal:** Modernize `/app/settings` while preserving the existing settings values, immediate-save versus draft-save behavior, API contracts and authorization.

**Architecture:** One existing page through public `@selfx/ui`; retain the existing settings API module, navigation visibility and backend authorization. Reuse scoped admin styling and semantic tokens. Execute inline in the current checkout; no agents, branches, dependencies, commits or deployment.

**Approved scope:** The user's Settings UI continuation and `docs/04-UI-UX-FLOW.md` Settings page archetype. Exclude mail/payment configuration, public login rendering, backend/database/env, mobile, Flutter kiosk and integration implementations.

## 1. Baseline and focused regressions

- [x] Add `frontend/web/app/app/settings/page.test.tsx`: establish exact immediate-save payloads for currency/preview/upload limits and explicit full login-draft save. Verify these before UI edits.
- [x] Add failing cases for labelled feature-card fields, pending control/Refresh protection and initial-load error recovery. Preserve failed login drafts for retry.

## 2. Page refinement

- [x] Edit only `frontend/web/app/app/settings/page.tsx`: add `AdminUiScope`, flat named settings sections and responsive spacing, visible immediate/draft-save guidance, labelled card inputs, loading/unavailable feedback, inline live success/pending and error alert.
- [x] Preserve all limits/options, settings helpers and API payloads. Use `disabled={loading || saving}` for controls, guard existing mutations against pending state, and keep `Save Login Page` as the only explicit draft-save action. Do not add a modal to a workflow that does not need one.
- [x] Keep green dropdown selection/hover, orange primary and existing secondary action styling. Avoid changes to shared primitives or public login components.

## 3. Verification and report

- [x] Run Settings tests plus existing navigation-access tests; frontend TypeScript and focused ESLint/format checks.
- [x] Build an isolated temporary frontend copy and use localhost Playwright fixtures at seven established viewport/theme profiles. Check keyboard dropdowns, immediate-save payloads, login draft/save/error retry, pending controls, load failure/retry and backend-denied access/write feedback. Run scoped axe scans in light/dark; no screenshots or actual settings writes.
- [x] Record edited/new files and evidence in `docs/admin-ui-poc/settings.md` and `settings-results.json`; link from README. Review diff for scope and stop isolated preview only. Leave user's local servers running.
