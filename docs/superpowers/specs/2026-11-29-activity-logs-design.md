# Activity logs: design and backend approval proposal

## Authorized work

Implement the authenticated web-admin Activity interface using the approved Users design, existing `@selfx/ui` components, scoped admin styles, original orange buttons/green dropdown states, regional date formatting and session-aware API utilities. The attached Enterprise Activity Logging brief authorizes frontend work, but explicitly requires separate approval for backend changes, migrations and new permissions. No mobile, Flutter kiosk, public web or integration application changes. No branches, commits, pushes or deployment.

The earlier Users no-screenshot instruction applies to that checkpoint; the new Activity brief explicitly requests Activity screenshots for its completion report.

## Current implementation findings

- `/app/activity` renders six hardcoded demonstration events; it does not query audit records.
- `AuditLog` in `backend/database/prisma/schema.prisma` already stores event ID, tenant (`organizationId`, the product Store), legacy location `storeId`, actor ID/snapshot, action, resource type/ID, request ID, metadata and database creation time.
- Existing indexes cover tenant/time, legacy location/time, actor/time, resource and request ID. There is no global `(createdAt, id)` browsing index or chronological action index.
- Writers already exist in authentication, account/role administration, Stores, catalog, kiosk administration, integrations, billing/credits/payments, settings/mail, app releases and content reports. Coverage presence does not imply complete success/failure/attribution coverage.
- The only existing audit reader is `/api/v1/admin/users/deletion-history`, restricted to deletion actions and Users permissions. It cannot serve a general Activity page or merchant audit access.
- Neither Platform nor Store permission registries define audit view/export permissions. Activity currently belongs to the shell's generic workspace routes.
- IP/source/outcome, before/after and impersonation details are inconsistently available in metadata rather than dedicated columns. Never fabricate missing historical values.
- Audit retention is separate from customer-image retention; no universal audit-retention duration was found. This change must not invent a retention period or delete historical records.

## Frontend design

One full-width Search input and Filters disclosure. Inside: category, action, actor search, status, source, from/to date, chronological sort; a single searchable Store selector appears only with server authorization. Options and export permission come from the access/capabilities response. Hide unsupported optional filters. No decorative summary cards or invented totals.

Table: Actor, Activity, Category, Target, Store, Status, Timestamp, Details. A Details dialog contains recorded IDs, actor/role, original administrator/effective identity or role, target, tenant, source, request ID, IP, timestamp, outcome/failure and safe before/after/metadata. Missing information says Not recorded. Human-readable descriptions fall back to formatted identifiers without hiding the original action in Details.

Use cursor-based chronological pagination for large append-only datasets, with the existing Previous/Next and rows-per-page controls. A frontend cursor stack supports Previous and displays the current page number; do not invent a total count. Search/filter/sort/page-size changes reset the stack. Refresh resets to the first page. Abort stale requests, including Details on close and context changes. Date inputs use inclusive UTC calendar days, explicitly labelled UTC; regional settings still control displayed timestamps.

Without a deployed Activity API, show a clear unavailable state, disable data-dependent controls/export, and never present fake data or an empty-success result. A 403 displays permission denial. Production fixtures are prohibited; synthetic records belong only in tests/browser interception.

## Approved read API

Base path `/api/v1/activity`:

- `GET /access`: authenticated capabilities, effective authorized scope, `canView`, `canExport`, filter options, Store-filter availability and export row limit. Optional requested Store is validated through existing tenant/impersonation authorization, never trusted.
- `GET /events`: `search`, `category`, `action`, `actor`, `storeId`, `status`, `source`, `from`, `to`, `sort=newest|oldest`, `pageSize=25|50|100`, opaque `cursor`. Stable `(createdAt,id)` order. Return summaries plus `pagination.nextCursor` and page size. Validate lengths, date ordering/range, sort, page size and cursor; bind cursor to its scope, filters and sort so another tenant/query cannot reuse it.
- `GET /events/:id`: same scope and view authorization as listing; return only the sanitized detail DTO. Missing or out-of-scope event uses the same not-found response.
- `GET /stores`: platform audit readers only; bounded paginated search for Store choices, with the existing searchable-dropdown interaction. Do not reuse the Users Store endpoint or require unrelated Users permissions.
- `GET /export`: same active filters/sort and authorized scope; requires both view and export authority. Bounded CSV up to 10,000 rows in batches; reject larger exports with a useful narrow-filters response rather than silently truncating. Quote/escape all fields and neutralize formula-leading/control/full-width variants. No new storage/job/export service. Audit successful exports using the existing audit table and do not send the file if export auditing fails.

Summaries contain ID, action/description, category, actor identity/recorded role where available, target, Store, status, source and timestamp. Details add request ID/IP, effective user or effective role/Store, optional safe changes and sanitized metadata. Derive only known outcomes; unclassified historical outcomes are Recorded, not Success. Do not label a current role as an event-time role. Unknown source, IP or effective identity remains absent.

Server DTOs explicitly allowlist safe metadata fields and bound depth/string/array size. Omit secrets, credentials, tokens, hashes, ciphertext, customer images/base64 and unnecessary customer/payment PII before serialization. The frontend adds defensive redaction for unexpected sensitive field names, but is not the security boundary. List, Details and CSV share the same projection/redaction rules.

## Approved authorization

- New Platform permissions: `AUDIT_LOGS_VIEW`, `AUDIT_LOGS_EXPORT`.
- New Store permissions: `audit.view`, `audit.export`.
- Preserve protected Superadmin's existing authority; do not automatically broaden existing custom or shared Store roles. New grants use the existing Roles interface and registry synchronization. No role-name checks in controllers.
- Platform requests require Platform audit permission and no active impersonation. Merchant/impersonated requests resolve the explicit/current Store and its effective permissions through existing services. Impersonation must not retain a Platform bypass for audit access.
- Store queries include only records with a server-verified tenant association. Do not expose global auth/platform events just because their actor is a Store member. Tenant-null legacy events are not merchant-visible by guessing from membership or arbitrary metadata.
- All access/list/details/options/export endpoints authenticate and authorize independently. Export requires view plus export. There are no update/delete endpoints.

## Concrete backend files proposed for approval

- Add `backend/api/src/activity/` controller, service, DTOs, projection/redaction/action registry, module and focused unit/integration tests.
- Register the module in `backend/api/src/app.module.ts`.
- Extend `backend/api/src/platform/platform-permissions.ts` and `backend/api/src/rbac/store-permissions.ts` with the four permissions and additive registry synchronization; preserve existing assignments/defaults.
- Extend existing audit writers only for proven missing essential context, using established transactional boundaries. Do not refactor all writers or log routine requests/refreshes beyond existing behavior. Document unfilled coverage gaps separately.
- Add one index-only migration in `backend/database/prisma/migrations/` and matching Prisma indexes: `(created_at,id)`, `(organization_id,created_at,id)`, `(action,created_at,id)`. No new tables, destructive schema changes, historical rewrites, retention jobs or migration deployment without explicit authorization.

Migration creation and local application are separate from production deployment. Verify plans against representative query filters; indexes do not imply every arbitrary substring search becomes inexpensive.

## Verification and scope of claims

Frontend tests: unavailable/denied/error/empty/loading, query serialization, date validation, stale responses, cursor reset/back, Details attribution and redaction, export permission/failure, keyboard focus, themes and responsive containment. Reuse Users/shell/customer regressions. Typecheck, lint and production web build. Isolated browser fixtures provide UI screenshots and interaction evidence, not proof of backend authorization.

Backend tests after approval: direct list/detail/export cross-tenant attempts, forged cursors, inactive permissions/Store/membership, impersonation containment, secret/image metadata, dangerous CSV cells, bounded exports and export-audit failure. No live production data mutation or production deployment.

## Security references

- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html): relevant attributes, exclusion/redaction, event verification, integrity and retention ownership.
- [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection): CSV escaping alone does not prevent formula execution; spreadsheet re-save behavior is a limitation and must be documented.

## Approval state

Frontend implementation was authorized by the attached request and approved Users design. The user separately approved backend APIs, four permissions and index migration creation. Migration application and deployment remain excluded. No existing audit writers, role assignments or retention policy are changed.
