# Customer discovery stage four — launch notifications

Implemented locally on 2026-12-13. Nothing was committed, pushed or deployed,
and no real notifications were sent. Other working changes were preserved.

## What changed

- Saved active products have **Announce launch** in their Store editor, including
  externally managed products when the staff member has product management access.
  Saved visible collections with active Store products have the same action in
  the collection editor. Unsaved changes must be saved first.
- The confirmation names the resource and explains the recipient and destination.
  Only **Notify followers** creates the event. Opening, saving, changing stock,
  importing and commerce synchronization never announce automatically.
- Each Store/product or Store/collection can be announced once. Repeated requests
  return the same event; network retries do not create another announcement.
  A later distinct collection/product can receive its own launch announcement.
- Current active followers with the existing notification preference enabled
  receive an in-app entry. Eligible registered devices receive a queued phone
  alert through the existing Firebase sender. Following alone does not opt in.
  New followers do not receive launches announced before they followed.
- Product alerts open product details. Collection alerts open that Store's
  catalog, retaining Store branding and the normal product/Try-On flow. An
  explicitly selected collection's name is announced; other private Storefront
  draft content is never exposed. No separate mobile collection page was added.
- Tapping always resolves the notification through the signed-in customer's API,
  checks current source availability and marks the owned entry read. Unavailable
  or other-account IDs do not navigate. Foreground alerts offer a View action;
  background and initial-message callbacks use the same owned lookup.
- Browsing an alert does not create a Try-On or Store visit, charge credits or
  change QR sponsorship. Existing saved-look notifications still use owned runs.
- New inbox/error copy is translated in all 20 mobile catalogs. Product and
  collection alert prefixes support the same 20 languages; merchant names and
  product/collection titles retain their original text.

## Persistence, permissions and delivery

Migration `20261213010000_customer_store_launch_notifications` adds:

- `CustomerStoreLaunch`: merchant Store ID (internal Organization), kind,
  resource ID, title, original eligible product IDs, actual actor ID, dates and
  durable fanout cursor/completion fields. Store/kind/resource is unique.
- Optional launch notification source and customer/launch unique identity. A
  database check requires exactly the appropriate run or launch source. Hard
  Store/event deletion cascades to inbox entries and existing delivery rows.
- A device `supportsStoreLaunches` capability, default false. Updated mobile
  registrations explicitly enable it. Old app devices keep look notifications.

Launch inbox entries expire after 30 days and existing notification cleanup
removes their delivery records. The small launch event remains as the deduplication
and actor record; it contains no customer photos or follower list. Existing image
retention is unchanged.

| Route | Access and behavior |
| --- | --- |
| `GET /api/v1/admin/stores/:storeId/customer-launches?kind=PRODUCT&resourceId=...` | Owned Store context and the corresponding product/Store permission; safe status only |
| `POST /api/v1/admin/stores/:storeId/customer-launches` | `{kind, resourceId}`; product management for products, Store update for collections; explicit idempotent announcement |
| `GET /api/v1/customer/notifications?includeStoreLaunches=true` | Authenticated customer's launch and look inbox; omitting the flag preserves the old look-only contract |
| `GET /api/v1/customer/notifications/:id` | Authenticated owned, unexpired and currently available target |

Merchant authorization uses existing staff authentication, session-scoped
impersonation and permission resolution. Cross-Store resources and suspended
Stores cannot be announced. Customer ownership is never accepted from input.
All notification responses are no-store. Private draft JSON, original product
snapshots, actor IDs, device credentials and image contents are not projected.

The existing minute worker processes at most five batches of 200 followers per
cycle, then the existing bounded delivery queue. Database transactions persist
inbox, device deliveries and cursor changes together. Unique keys make replay
safe. It rechecks account, preferences, follow, Store and resource eligibility
before each push attempt; unfollowing or disabling alerts cancels queued retries.
The existing lease/retry policy and encrypted registration storage are retained.
Inbox creation works without Firebase credentials for already opted-in customers.
Enabling the existing Phone alerts switch still requires a configured build and
server; this stage does not redefine that preference or its permission flow.

## Files to release

New implementation files:

- `backend/api/src/customers/customer-store-launches.service.ts`
- `backend/api/src/customers/customer-store-launches.controller.ts`
- `backend/api/src/customers/customer-launch-copy.ts`
- `backend/database/prisma/migrations/20261213010000_customer_store_launch_notifications/migration.sql`
- `frontend/web/components/store-launch-button.tsx`

New tests: launch service integration and merchant HTTP suites, dashboard launch
control tests, and `mobile/test/customer_launch_notifications_test.dart`. This
report and the stage-four plan are new documentation files.

Edited existing files: Prisma schema; customer module, discovery visibility helper,
notification controller/service and Firebase sender; merchant product/collection
editors; mobile push registration, inbox, shell and shared Store screen; existing
focused tests; all 20 mobile catalogs; evolution notes in the six project docs.
Several edited discovery/Storefront files were already untracked from earlier
stages or unrelated work; their existing content was retained. Release the scoped
source and migration together using normal builds, rather than uploading only
one controller or screen. No application dependency or environment flag was added.

## Verification

- 26 backend tests passed across launch integration, merchant launch HTTP,
  customer inbox/device HTTP and Firebase sender suites. They cover concurrent
  duplicate announcements, bounded/replayed fanout, late followers, opt-outs,
  compatible devices, ownership, permissions, inactive/cross-Store resources,
  collection privacy, localized payloads and unfollow cancellation during retry.
- Five existing notification integration cases passed against a migrated
  disposable local database: inbox ownership, encrypted registration and queue
  deduplication, revocation/preferences, transient/invalid delivery and expiry.
- An initial broader run found an unrelated existing release-download assertion
  expecting an HTTPS URL while the current implementation returns a relative
  download path. That test was left unchanged; it is excluded from the focused
  five-case notification rerun.
- 17 dashboard/editor tests passed, including confirmation, disabled unsaved
  resources, cancellation, same-identity retry and stale Store context handling.
- 32 focused mobile tests passed across discovery, catalog actions, notifications
  and services. The final seven launch tests were rerun after fixture cleanup.
  Normal 390px and narrow 320px RTL/1.8 text-scale inbox renders were reviewed
  using synthetic data and real SDK fonts in ignored `tmp/customer-launch-review/`.
  Dashboard interaction/DOM tests passed; no dashboard browser/device visual
  review or live Firebase delivery was performed.
- Backend TypeScript check, Prisma schema validation, six-file Flutter analysis,
  all new localization keys and whitespace checks passed. Full web type checking
  still has four existing diagnostics in homepage upload/theme code,
  `roles-workspace.test.tsx` and `vastra-homepage.tsx`; none is in the launch code.
- Prisma generation wrote the new bindings but hit the existing Windows DLL lock
  from the running API. Its installed and in-place engine SHA-256 values matched;
  the generated schema was synchronized without replacing the engine or stopping
  the API. The new models were verified through database integration tests.
- The migration is applied to disposable launch/mobile test databases and, under
  the earlier local migration authorization, `localhost:5433/selfx`. Prisma
  reports all **120 migrations applied**. No production database was touched.

## What next

The local database is ready. Rebuild/restart the API and web app to load the new
source, then build an updated mobile app. For production, apply the migration and
release the API before the new mobile build; existing devices remain compatible.
On an authorized test device, verify configured Firebase registration, consent,
foreground/background/cold-start taps and one controlled launch before rollout.
No real send, deployment or distribution was performed during this stage.

## Scoped GitHub release boundary (2026-12-14)

The approved push includes mobile authentication, discovery, favourites, following,
launch notifications, the product announcement control in the existing merchant
product editor, and their required backend/schema support. Shared Store logo,
asset and collection tables/migrations are included because discovery and launch
resolution read them. Their existing Store-purge cleanup is included as well.

Storefront theme renderers, theme settings, previews, navigation redesign,
collection/page editors and other pending web design changes stay local. The
collection announcement API is included, but its collection-editor control stays
with that excluded editor until the Storefront work is released. No Storefront
theme API/controller or theme-specific validation/settings are added by this
scoped push. Existing product-editor routes are retained in the committed version.

This source push does not itself migrate a production database or distribute the
mobile app. Rebuild/generate the normal backend client and apply all included
migrations before running the updated backend in a new environment.

The isolated staged snapshot passed 73 backend tests, 12 dashboard tests and
backend type checking with all excluded theme code absent. Its web type check
retains only the existing `roles-workspace.test.tsx` missing-export diagnostic.
The final 40-test mobile run also covers email authentication; the narrow
default-font inbox test now scrolls and waits for layout before tapping its
lazily built row. The final notification test analysis is clean.
