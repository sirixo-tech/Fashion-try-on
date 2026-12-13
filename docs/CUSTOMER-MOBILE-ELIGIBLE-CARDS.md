# Eligible customer product cards - 2026-12-14

Implemented locally in mobile and the customer API. No commit, push, deployment,
migration or app distribution was performed for this change.

## Result

Home/search and Store cards keep the reference rounded white frame, .75 image
aspect and compact title. Cards now use a peach favourite control and orange
outlined **Try it on** action with the existing sample-card hanger icon. Store
identity remains a compact secondary line. Detail, favourite and Try-On remain
separate actions; text inherits the app font and supports text scaling.

Only active Store garments with active same-Store categories, enabled Try-On and
safe supported media/import metadata are returned. Jewellery and disabled
products are hidden instead of showing a disabled button. Discovery detail reads
reject hidden products. The mobile client also suppresses stale unavailable feed,
favourite and detail responses.

Saved identities remain stored, including unavailable products. They are omitted
from saved-product responses and reject new saves while ineligible; owned removal
remains idempotent. Existing saved products reappear if eligibility is restored.
Merchant catalog APIs/data, kiosk catalog rules, customer photos, credits and QR
sponsorship are unchanged. The existing QR catalog already selects active enabled
garments. Customer barcode lookup now also rejects disabled/inactive products and
inactive or mismatched categories, while preserving its successful response shape.

Shared launch source lookup also requires eligibility. Hidden products or
collections without eligible products cannot create new customer announcements;
pending delivery/notification lookup fails closed. Existing inbox entries retain
historical alert text; an unavailable target cannot render its product details.

## Paging and fallback

Coarse eligibility is filtered in SQL. Existing media/import checks run on bounded
keyset batches of at least 50 candidates before assembling a customer page and
lookahead cursor. Hidden candidates cannot consume page slots. Recommended and
ascending/descending name order retain their cursor rules. A fresh feed uses the
same eligibility to decide whether any Store product exists globally. If none
exists, existing SelfX sample garments are returned. Empty Store, search or
audience results never substitute samples while eligible global inventory exists.
Sample people and stable sample IDs remain available.

## Files

Edited backend: customer discovery, barcode lookup and catalogue-action services, plus discovery,
action and launch integration fixtures/regressions. Edited mobile: discovery and
saved-product state, discovery catalog/detail widgets and their tests.
New: this report and the implementation plan. The six project evolution notes
and historical stage-one rules have a clarification. No model, image asset,
application dependency or migration was added. Pending theme work was preserved.

## Verification

- Reproduced old unavailable visibility, favourites and paging with failing tests.
- 64 backend tests passed across seven discovery, action, launch, HTTP,
  saved-product and photo-policy suites using disposable localhost databases.
  Paging crosses 55 unsafe-image candidates in all three sorts, keeps pages full
  and returns each eligible ID once.
- 33 mobile tests passed across discovery, actions, launch routing and services,
  including stale hidden favourites/details, orange hanger styling, normal
  navigation, sample fallback, narrow RTL and larger text.
- Backend TypeScript checking and six-file Flutter analysis passed.
- Reviewed synthetic feed/product/Store renders using real SDK fonts in ignored
  `tmp/customer-discovery-review/`. The final cards show readable orange button
  text and hanger icons with peach favourites. Physical-device review and real
  provider generation were not performed.

Rebuild/restart the API and distribute an updated mobile app to apply both parts.
No database migration is needed.
