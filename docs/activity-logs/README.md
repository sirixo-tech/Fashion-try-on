# SelfX Activity logs implementation

Verified on 29 November 2026. The user approved the Activity APIs/permissions and later requested migration application and the toolbar/calendar/table refinement. The index migration was applied to local `selfx` at `localhost:5433`; all 107 migrations were verified current and all three indexes exist. **Nothing was committed, pushed or deployed to production.** No environment files changed. The calendar refinement adds only the pinned `@daypicker/react@10.0.2` dependency and its required transitive packages.

## Approved toolbar and calendar refinement

The table now contains exactly **Time, Action, Category, Actor, Effective user, Store and IP**. The Action label is a keyboard-accessible button opening the existing Details dialog; target, outcome and other details remain available there. Date and time use account regional settings. Missing event-time roles, effective identity, Store association or IP are not fabricated.

The toolbar contains a wide search, one date-range button and Filters with an active count. Category, Actor email, Effective user email and authorized Store selection are the primary filter fields. Less-used Action, Status and Source controls remain inside Additional filters. Removable filter chips and one Clear all action replace duplicate clearing controls. Refresh and Export remain grouped in the page header.

The calendar uses official coss Calendar/Popover patterns at the project's existing pinned revision. It provides two months on desktop and one on narrow screens, month/year navigation, orange range endpoints, a soft range highlight, a distinct today marker, quick presets, selected-range preview, UTC context and Clear/Apply controls. Dates and presets remain a draft until Apply. Escape/outside dismissal cancels the draft; reopening restores the applied range. Clear also remains provisional until Apply. Calendar controls use existing SelfX tokens, portal scoping and keyboard support. Weekday/outside-date text contrast and popup landmark semantics were verified and corrected during browser checks. Dedicated public `@selfx/ui/calendar` and `@selfx/ui/popover` entry points keep the date-picker dependency out of the shared UI barrel; the final bundle report restores unrelated routes to approximately their pre-calendar load size.

The existing Activity read contract now supplies validated recorded IP/effective identity in summaries and accepts `effectiveUser` email filtering. SQL filtering, exports and signed cursor binding use that filter consistently. There is no new schema, permission, audit writer, historical backfill or retention change. Chronological sorting remains server-side; no unsupported total count or other column sorting was added.

On mobile the popup uses a coss-supported viewport anchor near the top of the screen. On constrained screens its body scrolls while its heading and Clear/Apply footer remain visible. Both actions and at least 70% of the month grid were verified simultaneously visible at an additional 390×700 viewport; see the [short-screen capture](screenshots/calendar-short-mobile.png). The 14 calendar/Activity component tests passed again after this placement refinement.

The month/year controls were subsequently adapted from the pinned coss `p-calendar-5` pattern to the existing SelfX SelectMenu. Their menus now use the approved green hover/selection states, scoped light/dark appearance and bounded scrolling. Numeric navigation values, disabled options and DayPicker's UTC/date-range behavior are preserved. A new focused regression covers styled menu selection, provisional navigation and Escape closing the nested menu without closing the calendar. This follow-up adds no dependency or production file and changes no backend, environment or database code. Verification: 17 focused component tests, public UI typecheck, lint, production build and the complete browser verifier passed. Eleven scoped axe scans include the open month menus. An additional 390×700 browser check verified month/year selection, scrollable years, February 2024/leap day and visible Apply. Verification targets only the active menu because the previous menu remains briefly mounted during its exit animation.

## Existing implementation and resulting behavior

The Activity route previously displayed six hardcoded demonstration events. The database already contained durable `AuditLog` records and many domain-specific writers, but there was no general audit reader, export API or audit permission contract. The Users deletion-history endpoint remains separate and unchanged.

The authenticated admin route now reads existing records through a dedicated, permission-checked API. It follows the approved Users design: a full-width search bar, one Filters disclosure, a table without a surrounding card, existing dropdown/button colors, regional timestamps and scoped light/dark styles. No invented summary metrics or production fixtures were added.

Filters cover category, action, actor, authorized Store, event outcome, recorded source and explicit UTC date ranges. Timestamps sort on the server. Signed cursors support Next/Previous and reset on filter, sort, size or refresh changes. The page shows actual page contents rather than an invented total. Dates are inclusive calendar days in UTC; displayed timestamps follow account regional settings.

Details show the event/action IDs, original actor, explicitly recorded event-time role, target, Store, timestamp, source, request ID, valid IP address, failure reason, effective identity/role and safe before/after changes where available. Missing values remain unrecorded. A null Store association is not assumed to mean Platform activity.

Loading, empty, service-error, unavailable-endpoint and permission-denied states are distinct. Requests are abortable. Human-session changes remount the workspace; permission, impersonation, Store and window-focus events recheck access and clear stale details/results. Browser focus returns to the Details trigger after closing the dialog.

## API, authorization and export

All routes are under `/api/v1/activity` and authenticate independently:

| GET route | Purpose |
| --- | --- |
| `/access` | Authorized scope, capabilities and filter choices |
| `/events` | Filtered chronological summaries with signed cursor pagination |
| `/events/:id` | Scoped, sanitized event details |
| `/stores` | Paginated Store choices for Platform audit readers |
| `/export` | Authorized filtered CSV and export audit record |

Platform access requires `AUDIT_LOGS_VIEW`; export additionally requires `AUDIT_LOGS_EXPORT`. Store access requires `audit.view`; export additionally requires `audit.export`. Definitions use the existing registries and Roles workflow. Existing role assignments are preserved. Legacy Staff/Support defaults do not gain audit access; protected Superadmin retains its existing all-permissions authority.

The API reuses `AuthService`, `PlatformAuthorizationService`, `StoreRbacService`, `TenantManagementService` and Prisma. Store predicates use the verified `organizationId`, which is the product Store tenant. The legacy child `storeId` is not substituted for it. Tenant-null events are not exposed to merchants by guessing from actor membership or metadata. Impersonation cannot use Platform audit authority or another Store. Out-of-scope and absent detail IDs have the same not-found response. There are no normal audit edit/delete endpoints.

JSON responses and downloads use `no-store`. Metadata is allowlisted on the server, bounded by depth/string/array limits and excludes credential, image and unnecessary personal-data fields. List, Details and CSV share the projection. Frontend metadata redaction is additional defense, not authorization. Event-time roles are not reconstructed from current roles.

CSV respects filters and scope, reads in batches of 500 and rejects matches above 10,000 rows instead of silently truncating. Fields are quoted/escaped; dangerous formula-leading/control/full-width variants receive a tab prefix inside the quoted cell. Export auditing must persist before a file is released. Spreadsheet programs can change protection when files are edited or re-saved; this is not a guarantee for every downstream spreadsheet workflow. See [OWASP CSV Injection](https://community.owasp.org/attacks/CSV_Injection) and [OWASP Logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Coverage and remaining gaps

The reader displays existing records without fabricating or backfilling historical events. Action names have friendly descriptions or a readable fallback. The action dropdown contains common known actions; search also accepts other recorded identifiers. Ordered category rules prevent broad Store prefixes from hiding catalog, role, payment or integration events.

| Area | Existing writer evidence / display category |
| --- | --- |
| Authentication and sessions | `auth/`: login, refresh, logout, signup, linking and password recovery |
| User administration | `platform/users.service.ts`, `user-deletion.service.ts` |
| Roles and permissions | `platform/access-control.service.ts`, `rbac/` |
| Impersonation | `stores/store-impersonation.service.ts`, session cleanup in `auth/` |
| Stores and legacy applications | `stores/`, `organizations/` |
| Products and catalog | Commerce/catalog writers and `stores/product-stock.service.ts` |
| Plans, subscriptions, payments and credits | `entitlements/`, `payments/`, Store plan selection and commerce |
| Kiosks and devices | Existing `kiosks/` administration/configuration events |
| Integrations and Public API administration | `integrations/`, `developer-api/`, Shopify/commerce connection writers |
| Settings, mail and system administration | `mail/`, `apps/`, `content-reports/` |

This inventory establishes writer presence, not complete event coverage. Existing writers were not redesigned by this approval. Important limits remain:

- Event-time actor roles, source applications, request IDs, failure context and before/after values are inconsistent in older records. Unknown outcomes say Recorded. Known outcomes are derived from action identifiers, not an account's `metadata.status`.
- Source filtering recognizes approved canonical uppercase/lowercase source values. Unrecognized legacy values are not presented as a known source or inferred from browser origin.
- Some impersonation records preserve the actual administrator and effective role/target Store but no effective user. The UI does not invent that user.
- Global authentication records and historical records whose Store relation was removed are not merchant-visible. Deleted actor snapshots are preserved when recorded; unsnapshotted identity changes cannot be reconstructed.
- The safe metadata allowlist intentionally omits unsupported fields, so not every historical change is available in Details.
- Audit records remain separate from debug logs, analytics and high-volume Try-On run/provider telemetry. This change does not add a new logging pipeline or log every request.
- No universal audit retention period was established. No deletion job or new retention duration was introduced. Storage access controls, tamper-evident archival and retention policy require separate operational/policy decisions; normal read-only APIs do not make the underlying database cryptographically immutable.
- Large-dataset performance was not benchmarked. Arbitrary substring/JSON filters can still scan records. The new chronological indexes were applied locally after the user's request; their benefit has not been measured on a production database.

## Migration and application boundaries

The additive migration is [`20261129000000_activity_audit_query_indexes/migration.sql`](../../backend/database/prisma/migrations/20261129000000_activity_audit_query_indexes/migration.sql). It adds `(created_at,id)`, `(organization_id,created_at,id)` indexes and `(action,created_at,id)`. It changes no business rows, existing indexes or role assignments. It was subsequently applied to the verified local database at the user's request. Production application, index-lock planning and API/web deployment remain separate operational steps.

No implementation files in mobile, Flutter kiosk, public-facing web pages or Shopify/WooCommerce applications changed. Shared types are additive and new CSS selectors are Activity-specific. Existing public `@selfx/ui` contracts and the Users page implementation remain intact. Existing Base UI/coss-adapted SelectMenu, SearchSelect, Dialog, Button, Table, FilterBar, PageHeader and AdminUiScope are reused.

## Verification evidence

| Check | Result |
| --- | --- |
| Frontend focused/regression suite | 98 passed across 10 files, including the calendar, Activity, navigation, Users, scoped portals, shell, tooltips and public customer upload. After isolating calendar entry points, 39 affected admin/public/calendar tests were rechecked and passed |
| Backend Activity and auth/RBAC regression suite | Current Activity suite: 36 passed, including effective-user SQL filtering, projection and cursor binding. The initial wider auth/RBAC run had 58 passed and 34 existing integration tests skipped because no disposable `USERS_TEST_DATABASE_URL` was supplied |
| Activity database verification | Included above; local Postgres transaction always rolled back. Exercises tenant predicates, cursor ties, actor/search/category/action/source/status/date filters, chronological order, details redaction, CSV and export persistence |
| HTTP/OpenAPI smoke | Final compiled Nest/Fastify routes passed with synthetic authentication/dependencies: authentication, validation, scope, headers, safe Details, export denial/auditing and Swagger generation |
| Production web build | Final isolated build passed, including lint/type validation and all 67 generated pages. Existing unrelated `no-img-element` warnings remain |
| Typechecks, lint and schema | Web/shared UI typechecks and backend compilation passed; targeted ESLint, Prisma schema validation and `git diff --check` passed |
| Browser checks | Final isolated production build in Chrome with intercepted synthetic APIs; light/dark desktop, 375/390/768/1024/1920 widths, no body overflow, dialog bounds, keyboard/focus, manual date range selection, arrow keys, month/year navigation, leap day, cancellation/presets, search/empty, category/date, pagination, sort, export, scope and error states |
| Accessibility | Eleven scoped axe scans: zero violations. This does not claim an application-wide accessibility audit |

The SQL test uses real queries but mocked authorization dependencies. HTTP smoke uses the actual compiled controller/service with synthetic dependencies. Browser fixtures verify UI behavior, not live authentication or deployed authorization. No real production data was read or changed. This is a focused verification set, not a claim that every repository test passes. An earlier authenticated-shell baseline had two unrelated impersonation-banner wording expectations; that component was not edited.

The local compiled API was restarted to load the new summary/filter contract. The anonymous effective-user query changed from DTO rejection (400) to the expected authentication rejection (401), `/ready` returned 200 with database `ok`, and the local web Activity route returned 200. This verifies route readiness, not a real user's authenticated end-to-end session. The temporary production-preview server was used only for synthetic verification.

The first isolated build attempts needed temporary-copy configuration import corrections. The final successful build uses the original configuration with a corrected temporary Windows file URL. Production config/env files were not changed. An automatic approval-service usage limit interrupted one final verification batch; it cleared and the checks resumed.

### Screenshots

All captures use clearly synthetic fixture identities/events, not production audit data. They document the resulting interface; no new baseline screenshot was manufactured from modified source.

- [Desktop light](screenshots/desktop-light.png) / [desktop dark](screenshots/desktop-dark.png)
- [Expanded filters light](screenshots/filters-light.png) / [dark](screenshots/filters-dark.png)
- [Details light](screenshots/details-light.png) / [dark](screenshots/details-dark.png)
- [Mobile filters](screenshots/mobile-filters.png) / [mobile details](screenshots/mobile-details.png)
- [Range calendar light](screenshots/calendar-light.png) / [dark](screenshots/calendar-dark.png) / [mobile](screenshots/calendar-mobile.png)
- [Styled month menu light](screenshots/calendar-month-menu-light.png) / [dark](screenshots/calendar-month-menu-dark.png)
- [Machine-readable browser results](screenshots/results.json)

### Reproduce

Run from the repository root unless noted. The database test explicitly rejects remote targets and always rolls back. Do not substitute a production database.

```powershell
node node_modules/typescript/bin/tsc -p packages/shared/tsconfig.json
node node_modules/typescript/bin/tsc -p backend/api/tsconfig.json
node backend/api/scripts/verify-activity-http.mjs
$env:RUN_ACTIVITY_DB_TESTS = '1'
node --env-file=.env node_modules/vitest/vitest.mjs run --root backend/api src/activity --maxWorkers=1
```

For browser verification, reuse the existing external Playwright/axe installation, set `SELFX_PLAYWRIGHT_MODULE` and `SELFX_AXE_MODULE` to its module paths and `SELFX_VISUAL_BASE_URL` to an isolated localhost web server, then run `node frontend/web/scripts/verify-activity-ui.mjs`. All API requests are intercepted; no real account credentials are required. This run used an isolated production build/server on port 3014 and did not replace the user's development output.

## Files to include when releasing this feature

**Edited existing files:**

- `backend/api/src/app.module.ts`
- `backend/api/src/platform/platform-permissions.ts`
- `backend/api/src/rbac/store-permissions.ts`
- `backend/database/prisma/schema.prisma`
- `frontend/web/app/app/activity/page.tsx`
- `frontend/web/lib/navigation-access.ts` and its test
- `packages/shared/src/index.ts`
- `packages/ui/src/styles/admin-ui.css`

**New implementation and verification files:**

- `backend/api/src/activity/`: catalog, query, projection, DTOs, controller, service, module and three test files
- `backend/api/scripts/verify-activity-http.mjs`
- The index migration linked above
- `frontend/web/components/activity-page.tsx`, `activity-filters.tsx`, `activity-details.tsx`, `activity-page.test.tsx`
- `frontend/web/lib/activity.ts`, `activity-display.ts` and their tests
- `frontend/web/scripts/verify-activity-ui.mjs`
- `packages/shared/src/activity.ts`
- Calendar refinement: `packages/ui/src/components/calendar.tsx`, `popover.tsx`, `frontend/web/components/activity-date-range.tsx` and its test; edited UI exports, third-party notices, UI package manifest/lockfile, Activity page/filter/client/query/projection/types/tests and the browser verifier
- `docs/superpowers/specs/2026-11-29-activity-logs-design.md`, the matching plan, this report and its screenshots/results

Release API, shared types and admin web together through the existing build pipeline. Existing non-Superadmin users need an explicit audit grant through the existing Roles interface. No new environment variables or removal of existing production variables is required.
