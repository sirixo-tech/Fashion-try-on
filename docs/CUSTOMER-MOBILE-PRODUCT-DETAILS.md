# Customer product details and model browsing - 2026-12-14

Implemented locally. No commit, push, backend deployment, migration or mobile
build/distribution was performed. Pending theme/design work remains untouched.

## What changed

- Home and Store cards show product name and Favourite in one row below the image.
  Store labels are omitted from cards. The orange outlined Try it on action stays.
- Store details reuse the existing sample-product pager, model strip, Upload my
  photo button and bottom Try it on action. Existing sample assets and IDs remain.
  Price and description are optional; a Store identity/Follow row appears below
  them and above the model chooser. Tapping Store identity opens its catalog.
- Follow/Following uses the existing shared state and permission-safe API, with
  orange outline and plus/check feedback. Sample garments have no Store row.
- Swipes and previous/next arrows follow the current filtered feed order. The
  opened product is selected initially. Further cursor pages are loaded using
  the same browsing state; the position counter describes loaded products.
  Additional-page failures preserve the current product and offer retry.
- Selected sample models persist between compatible products. Changing to an
  incompatible audience clears the model selection, and that explicit cleared
  choice does not reuse a previous Studio model. Models arriving after the
  details screen opens appear without replacing the current product.
- Every Store product is freshly resolved before it becomes actionable. Late
  requests cannot replace a newer selection; unavailable product content stays
  hidden, with retry and previous/next navigation available.
- Selected models and explicit photo upload are wired through Home, Store pages
  and notification product targets. Generation still uses existing personal-credit
  preparation, independently of QR visits. Gallery upload captures the intended
  session ID and ignores a returned photo if that session changes. No Try-On or
  credit use occurs merely from browsing or following.

## Files

Edited mobile UI files:

- `customer_demo_catalog.dart`: extended the existing shared product controls with
  optional current-product resolution, Store information/image rendering and
  cursor-page loading; legacy sample constructor arguments remain compatible.
- `customer_discovery_catalog.dart`: compact name/favourite cards and feed-context
  handoff for both Store and sample browsing.
- `customer_discovery_product.dart`: Store adapter using shared product controls,
  fresh eligibility reads, price/description and Store follow/navigation.
- `customer_shell.dart`: selected model and gallery-upload handoff to the existing
  personal Studio path, including notification entry points.
- `customer_store_follow.dart`: shared orange Follow/Following presentation.

Edited tests: `customer_discovery_test.dart` and
`customer_demo_product_swipe_test.dart`. New test:
`mobile/test/customer_store_product_details_test.dart`.
This report and the implementation plan are new documentation; journey, UI and
implementation evolution notes were updated. No package, backend code, asset,
localization key, permission or database structure was introduced.

## Verification

- Reproduced the missing Store model selector before implementation.
- 57 focused mobile tests passed across Store details, existing sample swipes,
  discovery, catalogue actions, notifications, services and email authentication.
  Cases cover current product/model action routing, compatible selection,
  Store-owned favourites, explicit upload callback, stale detail responses,
  deferred model loading, cursor extension/retry, unavailable product recovery,
  RTL/large text and personal session preparation with a selected sample model
  even while a matching QR visit exists.
- Focused analysis passed on the five UI files and three affected test files.
  Final Store-panel/render test changes were separately rechecked: 17 tests passed
  and final two-file analysis was clean.
- Reviewed synthetic feed, Store details, model/upload controls and Store page
  captures using real SDK fonts in ignored `tmp/customer-discovery-review/`.
  Captured narrow 320px RTL with 1.8 text scaling; interactions also pass in tests.
- Diff whitespace checks passed. No real provider generation, physical-device
  photo picker or real notification delivery was exercised.

Rebuild and distribute the mobile app to use this UI. The existing backend/API
contracts and previously applied database schema are sufficient.
