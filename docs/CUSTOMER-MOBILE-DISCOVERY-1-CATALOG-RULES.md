# CUSTOMER-DISCOVERY-1 — Catalog audit and rules

Updated decision (2026-12-14): customer browsing now shows only products eligible
for Try-On. This supersedes the earlier all-active/non-VTO display rule below,
which remains as the historical stage-one audit. Global sample fallback now uses
the eligible Store catalog. See `CUSTOMER-MOBILE-ELIGIBLE-CARDS.md`.

Stage one completed as a source audit and agreed catalog contract on 2026-12-13.
This stage changes documentation only. It does not add endpoints, publish a
feed, change the app, migrate data, or change existing kiosk/commerce behavior.

## Approved scope and decisions

The customer app will show a mixed Store-product feed with All / Men / Women,
product cards, product details and Store pages. Cards retain Favourite and Try
it on. Product details include name, optional description, price, Store identity
and Follow/Following in one row, plus Try-On. Tapping the Store name opens its
page with its logo, falling back to SelfX when no usable logo exists.

The user explicitly selected **all active Store products appear automatically**.
There is no merchant opt-in, new publish toggle or approval queue for product
discovery. Private website drafts remain private; automatic product discovery
does not publish those pages. Following and launch notifications are later work.

Current sample garments and sample people are retained. Samples are not deleted,
converted into Store inventory, or presented as products of a fake Store.

## Current implementation audit

| Area | What exists | What the next stage must handle |
| --- | --- | --- |
| Tenant identity | Merchant Store is the historic `organizations` row. Products have `scope` and `organizationId`. | Use product Store IDs, not legacy location `stores` IDs. Validate ownership on the server. |
| Products | `Product` already has name, description, audience, active/VTO flags, price/currency, image references, product URL and vertical. | Project existing records into a safe customer response; do not duplicate inventory. |
| Cross-Store browsing | `CatalogService` provides Store-bound kiosk queries. Customer Store listing requires a valid QR visit. | Add a separate customer discovery query. Never remove tenant restrictions or pass a null Store to kiosk queries to list everything. |
| Product access without QR | Barcode lookup returns Store product details. `createRun` already supports an eligible Store product with personal credits and no active visit. | Reuse the generation and credit services; add browsing-based selection rather than new billing logic. |
| Audience | Schema/Store DTOs accept strings. Editor uses MEN, WOMEN, UNISEX and KIDS. Some server defaults are lowercase `all`; imported products default to UNISEX. | Normalize the read projection and filters consistently. Do not infer gender from photographs. |
| Current mobile feed | `CustomerDemoCatalog` selects samples normally and QR-visit products in Store mode. Its client filters include UNISEX in Men and Women. | Select the global feed source on the server, then filter/page consistently. |
| Product detail | Current sample detail supports outfit/model selection; barcode details carry real product metadata. | Reuse presentation/media patterns while adding a proper catalog product screen and Store link. |
| Prices | Base price/currency exist. Native active variants have min/max projections. Kiosk DTOs intentionally suppress imported product prices. | Keep discovery display separate from purchasing policy; do not reuse the kiosk response unchanged or turn missing prices into zero. |
| Images | Products have remote URLs or private storage keys. Existing catalog reads sign storage URLs and provider fetching validates public destinations. | Return safe display URLs, never storage keys or integration credentials. Revalidate when loading provider inputs. |
| Branding | Homepage draft `heroSettings` has optional `logoUrl` / `logoStorageKey`; Store name comes from the tenant. | Project only approved Store name/logo fields. Do not return the full private homepage draft. |
| Favourites | `CustomerSavedGarment` persists DEMO/STORE identifiers per customer, and customer save/read/delete endpoints already exist. | Extend eligibility for globally browsable products in the later action stage; retain source IDs and ownership. No duplicate favourites table. |
| Samples | Shared backend catalog has 26 garments and 24 sample people, with allowlisted image loading; the mobile app maps stable IDs to packaged images. | Preserve IDs/assets and make the label SelfX Samples. People remain independent of garment feed selection. |
| Collections/following | Storefront collections belong to private draft content; there is no customer Store-follow relationship in the inspected schema. | Use a safe collection projection later. Following needs its own approved persistence, not merchant memberships. |

### Owning sources inspected

- `backend/database/prisma/schema.prisma`: Product, ProductCategory,
  CustomerSavedGarment, CustomerStoreVisit and Storefront draft models.
- `backend/api/src/catalog/catalog.service.ts`: `baseProductConditions`,
  `mapProduct`, `resolveKioskProductForTryOn`, image signing and variant prices.
- `backend/api/src/catalog/catalog-url-policy.ts`: public image URL/DNS checks.
- `backend/api/src/customers/customer-experience.controller.ts`: demo, barcode,
  saved-garment and QR-visit routes; customer identity and input boundaries.
- `backend/api/src/customers/customer-experience.service.ts`: `useDemo`,
  `createRun`, `storeProducts`, barcode lookup, saved garments and credit paths.
- `backend/api/src/customers/customer-demo-catalog.ts`: garments, people and IDs.
- `backend/api/src/stores/admin-stores.service.ts` and Store DTOs: active/VTO
  controls, category ownership, audience defaults and product projection.
- `backend/api/src/integrations/integration-catalog-sync.service.ts`: imported
  active status, UNISEX default, prices and normalized source records.
- `backend/api/src/stores/storefront-homepage.service.ts`: draft logo projection.
- `frontend/web/components/product-form-controls.tsx`: current audience choices.
- `mobile/lib/src/ui/customer_demo_catalog.dart` and
  `mobile/lib/src/experience/customer_experience.dart`: source selection,
  audience filters, saved garment actions and explicit payer/session handling.

This is a repository audit, not an inventory census or live-provider check.

## Rules for the next implementation stage

### 1. Automatic Store visibility

Include active products whose scope is STORE and whose owning Store is ACTIVE.
The product's category must belong to that same Store; inconsistent ownership
fails closed. An active product is browsable independently of `vtoEnabled`.
No separate public-listing flag is introduced. Include the existing GARMENT and
JEWELLERY verticals in browsing; unsupported Try-On is disabled rather than
silently enabling a new mobile provider path.

Inactive products, suspended/deleted/inactive Stores, cross-Store category
references and PLATFORM_DEFAULT rows are not discovery inventory. Store-owned
products imported from Shopify/WooCommerce use their normalized SelfX product
records and synchronized active status. A source variant does not become a
second feed card for its parent product. Private membership, integration,
customer-photo and staff records never enter a discovery response.

A category's inactive status continues to block existing Try-On resolution.
It is not a second product-publication switch: an otherwise active Store
product remains browsable, with Try-On unavailable when required by its category.

### 2. Audience and product types

Normalize case and surrounding whitespace when reading audience values:

| Stored audience | All | Men | Women |
| --- | --- | --- | --- |
| MEN | Yes | Yes | No |
| WOMEN | Yes | No | Yes |
| UNISEX or legacy `all` | Yes | Yes | Yes |
| KIDS | Yes | No | No |
| Empty/unrecognized | Yes | No | No |

Keep unknown values explicit in the normalized result rather than inventing a
Men/Women classification. Imported UNISEX is the current stored default, not a
claim that an image classifier established gender. This stage does not rewrite
merchant data, change the kiosk's audience API, add a Kids tab, or change person
age/generation policy. Garment audience is separate from sample-person selection.

### 3. Global source selection and samples

Determine whether eligible active Store products exist **before** audience,
search, Store-page and pagination filters. Use one source for a feed snapshot:

| State | Customer experience |
| --- | --- |
| No active Stores, or no eligible active Store products | Show the existing garments as SelfX Samples. |
| At least one eligible active Store product exists | Show Store inventory; do not blend in sample garments. |
| Men/Women/search has no match | Show an honest empty result; do not switch to samples. |
| A later page is empty | End pagination; do not switch to samples. |
| Catalog request/database fails | Show an error/retry state; failure does not mean there are no Stores. |
| A particular Store has no available products | Its page is empty/unavailable; never label samples as that Store's products. |

Keep the 24 sample people available to Try-On independently of this fallback.
Continue to allow customers' own photos. Samples have `source: DEMO`, no merchant
Store ID, no Follow action and no fabricated merchant price. Their customer-
facing label is SelfX Samples; storage/API IDs are preserved for favourites and
existing saved history. Store-sponsored sessions continue to reject sample
GARMENT input; sample PERSON choices use the existing owned/consented asset path.

### 4. Images, descriptions and logo fallback

Return only a whitelist: product/source IDs, Store ID/name, optional description,
audience/vertical, display price, display image information and Try-On status.
Product image storage keys remain server-side; use the existing short-lived
signed-read mechanism. Refresh expired URLs without duplicating products or
changing their stable IDs. Validate remote display URLs before exposing them;
prefer HTTPS, and use an image placeholder for missing/unsafe/unloadable media.
Never replace a real Store product's image with a sample garment image.

Preserve Store-entered names/descriptions as content, not app translations or
executable HTML. Omit blank descriptions. Keep unavailable images separate from
product activity; a placeholder does not cause sample fallback.

For Store pages use the validated current Store logo fields when available,
otherwise the bundled SelfX logo, including load failure. Project only the logo
from draft branding data; this does not publish draft homepage copy, menus,
private assets outside that logo, or arbitrary JSON. Never expose a raw key.

### 5. Prices

Read amounts/currency from trusted server records. A valid zero is zero; absent
or invalid price/currency is unavailable, not free and not a guessed currency.
Amounts remain integer minor units with the recorded currency, formatted by the
app. Do not add commission text or perform an invented currency conversion.

Reuse native variant pricing rules for fixed/range display; calculate native
minimum/maximum from eligible active variants with same-Store ownership. A range
must not be shown as a single exact price. Imported prices may be displayed from
the current normalized source records, but are read-only indications, not a
promise of checkout availability. Imported variant pricing needs the normalized
mapping path; do not run native stock pricing over external variants. If no
reliable price is available, omit the price. Discovery does not create checkout,
change external/native purchasing permissions, or fetch merchant credentials on
the device.

### 6. Visibility, Try-On and who pays are separate

A visible card does not imply that Try-On is available. At generation time the
backend must still check Store/product state, active same-Store category,
`vtoEnabled`, supported mobile garment path, image validity, imported category
rules and customer/session/credit entitlement. Missing or changed eligibility
returns an unavailable result; it does not charge a different payer.

Normal Home, product and Store-page browsing starts a PERSONAL Try-On session,
including when the customer previously scanned a QR. Only an explicitly chosen,
server-validated, unexpired matching Store QR visit creates Store sponsorship.
Opening a Store page, tapping Follow, or supplying a Store ID never creates a
visit. Preserve payer confirmation, idempotent credit reservation, refund/release
on failed generation and no personal-credit fallback from a failed Store payer.
Both card and detail Try-On buttons must call the same existing generation path.

### 7. Stable mixed order and identity

Use a server-issued feed snapshot/seed and deterministic mixed ordering with a
unique product-ID tie-breaker. Keep the order and scroll position while opening
and returning from details. Refresh may start a new snapshot. Page/query/filter
changes must bind to that snapshot and source; do not apply random sorting anew
per page. Use bounded pagination (start with 20 items, maximum 100), an opaque
cursor, and recheck active state on each read. Never return an inactive product
merely to preserve an old page. Avoid duplicates across pages.

A product keeps its SelfX ID; two Stores with similarly named products remain
distinct. DEMO and STORE sources stay distinguishable. Preserve all existing
customer accounts, wallets, garment favourites, generated looks and person assets.

## Stage-two handoff — not implemented in stage one

1. Add customer discovery reads in a dedicated controller/service in the existing
   NestJS API. Use explicit safe selects over active Store products; do not
   weaken kiosk catalog scope. Implement filter normalization, mixed snapshot
   ordering, pagination, global sample fallback and safe media/price projections.
2. Add product and Store reads with the same visibility rules. Return only the
   public projection. Use current Store name/logo; keep private draft pages and
   unauthenticated admin routes closed. Recheck inactive/suspended records.
3. Replace the mobile Home source with the discovery response. Keep the current
   card pattern with Store/Favourite/Try-On controls; add actual product details
   and Store navigation. Retain sample people and the sample-only fallback.
4. Keep favourites and existing Try-On behavior compatible while wiring browsing;
   finish globally browsable favourite eligibility, follow persistence and
   card/detail action synchronization in stage three. Use the existing saved-
   garment table instead of inventing a duplicate. Do not infer sponsored billing
   from navigation or auto-join a Store visit.
5. Add following and explicit product/collection launch events/notifications only
   in their approved stages. Automatic product appearance is not automatically a
   launch notification: routine edits/sync must not message all followers.

Acceptance cases for stage two: zero Stores; only inactive products; multiple
active Stores; active but VTO-disabled product; only unisex/unknown/Kids products;
empty filter/search/next page; network failure; Store suspension during browsing;
missing/broken logo and product image; variable/absent/mixed-currency prices;
imported products; repeat/back navigation; tenant-private field exclusion; and
unchanged sample/favourite identifiers. Customer credit and valid QR sponsorship
must be covered through the existing shared Try-On service before rollout.

## Verification and limitations

Checks were run against the existing implementation without changing production
source or test files:

- Backend sample/media/product-kind/saved-garment/customer-HTTP selection:
  23 passed, 2 failed. Both failures are stale staff Store-QR mock expectations:
  the permission call now receives a fourth argument, while those tests expect
  three. The unauthorized read itself still returns 403.
- Four selected PostgreSQL credit tests with simulated storage/provider:
  3 passed, 1 failed. Idempotent reservation/release, Store-only charging/refund
  and rejection of arbitrary/cross-Store outfits passed. The personal Store-
  product test reaches payer PERSONAL, organizationId=null and RESERVED, then
  fails an existing balance expectation: with 3 granted and 1 reserved it expects
  3 remaining, while the implementation reports 2. Later assertions in that
  test were not reached; do not describe the full case as passing.
- The integration fixture requires SELFX_INTEGRATION_ENCRYPTION_KEY. Initial
  selected cases stopped at this missing test configuration. Rerunning used an
  ephemeral 32-byte test key in process memory, not a production key or .env edit.
- Mobile personal/sample/session selection: 5 passed, 2 failed. The failures are
  an off-screen Custom credits control in an old 800x600 test and a Store-join
  fake missing a current string response field. Relevant samples and personal
  credit preparation passed; Store-sponsored mobile coverage needs its fixture
  updated before relying on it.
- Sample product swipe/detail/category/sort/RTL suite: all 6 passed.
- PostgreSQL catalog Store-isolation suite: all 7 passed.

The five unresolved test assertions/fixtures predate this documentation-only
stage. They are recorded as follow-up work, not silently fixed or counted as
passing. All database verification uses disposable localhost
customer_mobile_test with simulated providers/media. No production inventory,
customer data, merchant settings, live image generation, push notification,
Git commit/push, app build or deployment was performed. No current customer feed
behavior is claimed to implement these future rules.
