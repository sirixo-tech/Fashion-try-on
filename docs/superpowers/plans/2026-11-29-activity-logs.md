# Activity Logs Implementation Plan

> Execute inline using Superpowers executing-plans, TDD and verification-before-completion. The user's direct scope/approval instructions override skill examples about extra agents, worktrees, branches and commits. None are authorized.

**Goal:** Replace the demonstration Activity page with a secure admin audit interface using existing audit persistence and the approved SelfX Users design.

**Architecture:** Reuse `@selfx/ui`, the scoped admin stylesheet, session-aware API functions and backend `AuditLog`. The user separately approved backend APIs, permissions and index migration creation. Applying migrations and deployment remain excluded. An unavailable API produces an unavailable state, never fake successful data.

**Tech Stack:** Next.js/React, TypeScript, existing Base UI/coss adaptations, Vitest/Testing Library, isolated Playwright/axe; NestJS/Prisma/Postgres only after approval.

**Spec:** `docs/superpowers/specs/2026-11-29-activity-logs-design.md`.

## Constraints

- Preserve Users, existing orange/green palette, public web, mobile/kiosk/integration applications and current role assignments.
- No invented audit events, metrics, statuses, sources or event-time roles.
- No backend edits/migrations/new grants before explicit approval; no production migration application, commits, pushes or deployments.
- User request includes Activity screenshots; use synthetic records only and label unavailable-backend limitations.

## Task 1: Read model, client and security presentation

Files: add `frontend/web/lib/activity.ts`, `activity.test.ts`, `activity-display.ts`, `activity-display.test.ts`.

- [x] Write red tests for filter serialization (including cursor/scope reset inputs), explicit UTC boundaries, invalid date range, optional Store omitted when absent, denied/missing endpoints and defensive nested redaction of secrets/images.
- [x] Run focused Vitest and confirm missing implementation failures.
- [x] Implement typed access/list/detail/Store-options/export clients using `selfxApi`/`selfxApiBlob`, no-store and AbortSignal. Reuse the proposed contract exactly. Implement bounded safe display helpers without claiming client redaction replaces server redaction.
- [x] Verify the tests pass and typecheck the public types.

## Task 2: Approved Activity page and Details

Files: replace `frontend/web/app/app/activity/page.tsx`; add `frontend/web/components/activity-page.tsx`, `activity-filters.tsx`, `activity-details.tsx`, `activity-page.test.tsx`; extend only route-scoped Activity rules in `packages/ui/src/styles/admin-ui.css`.

- [x] Write red tests for no demo events, unavailable/denied states, search/filter UTC query behavior, cursor Next/Previous/reset, current scope changes, Details open/close, effective-actor fields and export restrictions.
- [x] Implement header/Search/Filters/table/pagination with existing public `@selfx/ui` components and current session/Store context. Import admin.css only on this route. Load no records until server access authorizes it.
- [x] Implement the controlled Details dialog with abortable loading, safe changes/metadata, sensible missing values and explicit focus return.
- [x] Use the public SearchSelect for authorized Store filtering and incremental options; no separate Store search/pagination controls on the page. Hide unavailable optional filters and unsupported exports; do not invent counts/cards.
- [x] Run the focused tests to green, then inspect the diff against the scope.

## Task 3: Backend approval checkpoint

- [x] Present the concrete spec's API, four permissions and index-only migration proposal. Ask for explicit approval because the attached request sections 8/10 require it.
- [x] Continue authorized frontend work while awaiting an answer; do not edit backend/schema/permission registries based on elapsed time.
- Not applicable: backend approval was received. Migration application and deployment were not approved and were not performed.

## Task 4: Backend implementation, only if separately approved

Files and contracts are listed in the spec's concrete backend proposal.

- [x] Before edits, add failing tests for authorization/tenant/impersonation containment and sanitization/CSV/cursor limits.
- [x] Implement the read-only controller/service with shared scope/projection logic; add permissions without silently changing role maps; add only the approved indexes.
- [x] Verify unit and applicable isolated database integration tests using the existing local test workflow. Apply migrations only to a verified authorized local target if explicitly included in approval.
- [x] Document incomplete legacy context and missing writer coverage; no fabricated backfill or unapproved retention policy.

## Task 5: Verification, build and review

- [x] Run Activity tests and the relevant Users, portal, shell and public customer-upload regressions serially; record baseline failures separately.
- [x] Run web/shared UI TypeScript and targeted ESLint plus `git diff --check`.
- [x] Run production web build with process-only validation API settings. Use isolated build output so the user's active dev server is not interrupted; do not change production env files.
- [x] Use isolated Playwright with synthetic API interception for desktop/mobile/light/dark, keyboard, scope changes, Details and export; capture Activity screenshots requested by the new brief. Verify no excluded app implementation changed.
- [x] Self-review the diff for scope, type contracts, stale async state, secret leakage and misleading claims. Do not spawn agents or commit.
- [x] Report existing findings, implemented/blocked capabilities, modified/new files, supported categories, coverage gaps, security limits, tests/build evidence and the separately approved backend scope.
