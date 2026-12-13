# Customer discovery stage two — 2026-12-13

Stage two adds the real browsing API and mobile screens defined by
`CUSTOMER-MOBILE-DISCOVERY-1-CATALOG-RULES.md`. Changes are local; no push,
deployment, production migration or app distribution has been performed.

## Customer-visible behavior

- Normal Home lists active products from active Stores automatically. The
  All / Women / Men filters, search and Recommended / name sorting run on the
  server. Unisex and legacy `all` match both Men and Women.
- Cards show product image, name, Store name, existing Favourite and Try it on.
  Tapping a card opens fresh product details with optional description, reliable
  price/range, Store link and Try-On. Unavailable Try-On is disabled.
- Tapping the Store row opens that Store's own filtered product page. Its logo
  appears when available; missing/unloadable logos use the SelfX asset.
- If the entire eligible Store catalog is empty, Home uses the existing SelfX
  sample garments. Empty search/filter/Store/page results never substitute
  samples. Network failures show retry instead of pretending inventory is empty.
- Sample people, sample product details, customer photos and existing favourites
  remain available. No sample IDs or saved history are rewritten.
- Browsing never creates a QR visit. Discovery Try-On rechecks the product and
  explicitly prepares the existing PERSONAL-credit session. Existing QR Store
  mode and its sponsored Try-On remain separate and unchanged.

## API contract

All routes require an active customer session and send `Cache-Control: no-store`:

| GET route | Result |
| --- | --- |
| `/api/v1/customer/discovery/products` | `{ source, data, nextCursor }` |
| `/api/v1/customer/discovery/products/:id` | Allowlisted product details; stable Store UUID or existing sample ID |
| `/api/v1/customer/discovery/stores/:id` | `{ id, name, logoUrl }` for an active Store |

Product query: `audience=ALL|MEN|WOMEN`, optional `search` (120 characters),
`storeId`, `sort=RECOMMENDED|NAME_ASC|NAME_DESC`, `limit` (default 20, maximum
100), and `cursor`. Mixed order uses a server seed and ID tie-breaker. Signed,
query-bound cursors expire after 30 minutes. Refresh starts a new snapshot.
Products created or edited after its timestamp wait for refresh, preventing
edits from moving the same product across pages; active state is rechecked.

The response includes only source/ID, name, optional description, normalized
audience, vertical, Store ID/name, display image URL, price/range and Try-On
availability. It excludes storage-key fields, memberships, integration secrets,
source metadata and private Storefront content. Store/category ownership is
checked server-side. Kiosk catalog queries are not broadened.

Stored images use short-lived signed reads after Store-prefix checks. Remote
display URLs must pass existing public-URL validation and use HTTPS. Provider
fetching retains its existing DNS/redirect/image validation; display eligibility
is not a promise that a remote image will remain reachable at generation time.
Branding additionally verifies the logo's Store asset record before signing.
Broken images have a neutral placeholder and can be refreshed.

Native ranges use active same-Store variants. Imported ranges read active
normalized external variant mappings; mixed/invalid currencies are omitted.
Missing price stays missing and valid zero stays zero. No checkout is added.

## Files

New runtime files:

- `backend/api/src/customers/customer-discovery.controller.ts`
- `backend/api/src/customers/customer-discovery.service.ts`
- `mobile/lib/src/experience/customer_discovery.dart`
- `mobile/lib/src/ui/customer_discovery_catalog.dart`
- `mobile/lib/src/ui/customer_discovery_product.dart`

Edited runtime files: customer module registration, mobile `customer_shell.dart`
and all 20 translation catalogs (seven new discovery strings). New tests cover
discovery HTTP/PostgreSQL and Flutter browsing. The shared mobile API fake adds
the new discovery response shape. No schema or dependency change is introduced.
The six project documents reference this stage and the stage-one contract.

## Verification

- API: 35 tests passed across discovery HTTP/PostgreSQL, existing kiosk Store
  isolation, sample assets and saved garments. Global catalog tests use their
  own disposable localhost `customer_discovery_test` database and simulated
  storage. Existing migrations were applied only to that local test database.
- API TypeScript typecheck passed.
- The focused Flutter run passed all 13 discovery/sample tests, including
  stale-response rejection, paging
  deduplication, sample identity/model handoff, normal PERSONAL session with an
  existing matching QR visit, product/Store/back navigation, and 320px RTL with
  1.8 text scale. Existing sample swipe/model/favourite/sort tests also passed.
- Changed Flutter files passed analysis. Local render checks cover feed,
  product details and the Store page with SelfX logo fallback, using a bundled
  garment through simulated HTTP. Captures are in ignored
  `tmp/customer-discovery-review/`; they are not live Store screenshots.
- Broader `customer_app_test.dart` still has four stale expectations: `HELLO,
  AVA`, old `Scan Store QR` tooltip (two cases), and `Saved` instead of `My Looks`.
  Those labels were already absent in the pre-stage shell. They were not changed
  to hide the failures. Other app tests passed in that run.
- No live provider, production catalog, device installation or notification
  delivery was tested. Stage one's separately recorded billing/HTTP/fixture
  failures were not changed by this stage.

## Next

Stage three finishes globally browsable favourite eligibility and synchronization
using the existing saved-garment table, adds persistent following and the Follow
row, and expands end-to-end action/billing coverage. Following is not shown as a
nonfunctional button in this stage. Existing favourite restrictions for products
ineligible for the current garment flow remain until that action stage.

Stage four adds deliberate launch events and follower notifications. Routine
catalog edits/sync do not send notifications. Storefront draft collections remain
private; this stage publishes only the agreed product and logo projection.

To use this feature outside development, deploy the updated customer API and
distribute an updated mobile build. No new database migration is required by
stage two. Unrelated working changes have been left in place.
