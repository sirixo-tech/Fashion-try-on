# Customer discovery stage three — 2026-12-13

Stage three implements the follow/favourite actions agreed in stages one and
two. All changes are local. No production migration, Git push, deployment,
mobile distribution or launch notification was performed.

## What changed

- Customers can Follow/Following a Store from its row in product details and
  from its Store page. The state is saved per customer and restored on sign-in.
  Tapping Following unfollows. Loading, retry and mutation failure keep the last
  confirmed state. Long Store names and larger text retain usable controls.
- Favourites now use the same visibility and safe product projection as browsing.
  Active products can be saved without a QR visit even when Try-On is disabled,
  the category is inactive or the current mobile Try-On path does not support
  the product. These favourites do not acquire Try-On eligibility.
- A save returns the complete canonical saved item immediately. Feed/detail
  hearts and saved items share state. Repeated taps are suppressed while a
  mutation is pending; older refreshes cannot overwrite completed changes.
  Failed mutations retain confirmed state and allow retry. Account changes clear
  preferences and ignore late responses/errors from the old account.
- Inactive/deleted products or suspended Stores remain removable saved entries
  with unavailable product data. They cannot start Try-On. Sample IDs, sample
  people, existing favourites and generated looks are retained.
- Store products launched from favourites use the normal discovery action:
  recheck the product and prepare a PERSONAL-credit session. Opening a page,
  following, favouriting or having an earlier matching QR visit never changes
  that payer. The explicit QR Store catalog keeps its sponsored flow.

## Persistence and API

Migration: `20261213000000_customer_store_follows` adds `CustomerStoreFollow`
(`customer_id`, `organization_id`, `created_at`). The customer/Store composite
primary key makes repeated follows unique. A reverse Store/customer index is
available for the later notification audience. Store means the existing internal
`organizations` merchant tenant, not the legacy location `stores` table.

Both foreign keys cascade on hard deletion. Existing account anonymization now
explicitly deletes that customer's follows in its transaction. Suspended Stores
cannot receive new follows; existing relationships can be unfollowed. Read state
contains only the current customer's Store IDs, including any unavailable Store
they previously followed. No membership, role, credit entitlement or notification
permission is created by following.

All following routes require customer authentication and use no-store responses:

| Method and customer route | Result |
| --- | --- |
| `GET /api/v1/customer/discovery/following` | `{ storeIds }` for the session customer |
| `PUT /api/v1/customer/discovery/stores/:id/follow` | `{ storeId, following: true }` |
| `DELETE /api/v1/customer/discovery/stores/:id/follow` | `{ storeId, following: false }` |

Existing `/customer/saved-garments` URLs and DEMO/STORE keys are retained. POST
adds `item` alongside `saved: true`; existing readers keep their prior fields.
Store saved products additionally carry the discovery projection and `storeId`
for compatibility. Customer ownership comes from authentication, never the body.
Writes lock the active customer row, preventing a concurrent account deletion
from leaving new preferences behind. Product/category/Store rows are checked and
locked when saving; new follows check and lock an active Store. Repeated writes
are idempotent at the database boundary.

## Files

New files:

- `backend/api/src/customers/customer-catalog-actions.service.ts`
- `backend/api/src/customers/customer-catalog-actions.integration.spec.ts`
- `backend/database/prisma/migrations/20261213000000_customer_store_follows/migration.sql`
- `mobile/lib/src/ui/customer_store_follow.dart`
- `mobile/test/customer_catalog_actions_test.dart`
- This report and the stage-three implementation plan.

Edited: Prisma schema; customer module and account cleanup; discovery service,
controller and tests; legacy favourite service methods (now delegate to the
shared actions service); customer experience state, shell, product/Store pages
and favourite-products screen; two new strings in all 20 localization catalogs.
Existing test constructors receive the new dependency. Auth and credit tests
exercise cleanup and the complete favourite/follow-to-personal-Try-On path.
Other existing working changes remain in place.

## Verification

- 56 API tests passed across seven catalogue action/discovery, Store-isolation,
  sample, favourite and photo-policy suites against disposable local PostgreSQL.
- Six selected shared credit integration cases passed: personal Store-product
  Try-On, idempotent reserve/release, final-credit concurrency, Store-only
  charging/refund, cross-Store outfit rejection and daily QR sponsorship limits.
  The personal case follows/saves first, creates no visit, reserves one personal
  credit, leaves the Store balance unchanged and releases the failed run once.
  Its old remaining-credit expectation was corrected from 3 to 2 while 1 of the
  3 credits is reserved. It was rerun successfully after the final fixture edit.
- One real account deletion integration case passed, confirming only the
  deleted customer's follows are removed. API TypeScript typecheck passed.
- 21 focused mobile tests passed: shared controls, full saved product data,
  stale refreshes, failed/repeated mutations, sign-out with pending actions,
  unavailable favourite removal, 320px RTL with 1.8 text scaling, personal payer
  preparation and existing sample/discovery navigation. Local render review
  checked Follow in product details and synchronized Following on the Store page.
  Captures in ignored `tmp/customer-discovery-review/` use simulated data/media.
- Follow/Following strings were validated in all 20 JSON catalogs. Diff whitespace
  checks passed. Final Flutter analysis retains the pre-existing unbraced `if`
  in the unrelated saved-result action at `customer_experience_screens.dart:3261`;
  it was deliberately left outside this change.
- Prisma schema validation passed. The initial client-generation command wrote
  the new bindings but failed copying a DLL held by the running local API.
  The existing binary's SHA-256 matched the installed Prisma engine; it was kept
  in place, the generated schema was synchronized, and the new client/model was
  verified by the database tests. The running API was not stopped or rebuilt.
- The migration was applied only to disposable localhost discovery/mobile/auth
  test databases. No real provider generation, production inventory, device
  installation, notification delivery or full production build was tested.
  Older broad app-label/staff-QR mock failures recorded in prior stages were
  outside this stage and were not changed.

## What next

For release, apply the new migration to the target database before deploying the
updated API, generate the Prisma client in the normal build, then distribute an
updated mobile build. These release actions require separate authorization.

Stage four adds explicit product/collection launch events and follower alerts,
respecting customer notification preferences. Routine product edits/sync still
send no launch notifications. This stage adds no launch event, push job, email,
merchant follower-management UI or new image retention behavior.
