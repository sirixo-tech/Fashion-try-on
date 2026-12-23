## Document Evolution

### SHARED-BRANDING — Store header and catalog image loading (2026-12-15)

Store owners upload a logo in General settings. Superadmin sets the platform default. Customers see Store branding on Store pages, with the platform and bundled SelfX fallbacks; shared Store app links keep normal sign-in and profile setup gates. See `CUSTOMER-MOBILE-BRANDING.md`.

### CUSTOMER-DISCOVERY — Shared product Try-On controls (2026-12-14)

Store product details retain the existing sample-model chooser, Upload my photo and primary Try it on flow. Product name/price/description precede the Store/Follow row. Swipe or arrows browse the current filtered products, with compatible model selection retained and additional pages loaded when available. Discovery continues to use personal credits. See `CUSTOMER-MOBILE-PRODUCT-DETAILS.md`.

### CUSTOMER-DISCOVERY — Eligible product cards (2026-12-14)

Home, search and Store pages show only eligible Try-On products. Saved products disappear while unavailable without deleting saved identities. Existing SelfX garments remain the global empty eligible-catalog fallback; sample people remain available. See `CUSTOMER-MOBILE-ELIGIBLE-CARDS.md`.

### CUSTOMER-DISCOVERY-4 — Announce and open launches (2026-12-13)

Merchant saves a product or visible collection, chooses Announce launch and confirms Notify followers. Eligible followers see an inbox entry and, on a configured compatible device, a phone alert. Product alerts open details; collection alerts open the Store catalog. Normal Try-On credit rules remain unchanged. See `CUSTOMER-MOBILE-DISCOVERY-4.md`.

### CUSTOMER-DISCOVERY-3 — Follow and save across screens (2026-12-13)

Product Store row and Store header share Follow/Following state. Saving updates
feed/detail hearts and saved items immediately after confirmation; retries retain
confirmed state. Unavailable products remain removable, with Try-On disabled.
Saved Store product Try-On stays personal; explicit QR Store mode stays sponsored.
See `CUSTOMER-MOBILE-DISCOVERY-3.md`.

### CUSTOMER-DISCOVERY-2 — Browse product and Store (2026-12-13)

Normal Home -> product details -> Store row -> Store-specific products is now
implemented. Back retains the feed state. Search/filter misses stay empty; global
empty inventory uses SelfX Samples. Card/detail Try-On explicitly uses personal
credits; QR Store mode remains separate. See `CUSTOMER-MOBILE-DISCOVERY-2.md`.

### CUSTOMER-DISCOVERY-1 — Catalog audit and rules (2026-12-13)

The planned flow is mixed All/Men/Women cards -> product details -> Store page
from the Store name. Cards/detail keep Try-On; Store identity includes Follow
later. No real Store inventory globally means clearly labelled SelfX Samples; no
match within a filter means an empty result. Sample people remain available.
Browsing stays customer-paid; a valid explicit Store QR visit is required for
sponsorship. Stage one documents this flow only.

### CUSTOMER-MOBILE — Email-first authentication (2026-12-13)

Customers create an account with name/email/password and Terms acceptance,
verify the email code, then sign in with email/password or Google. Forgot
password uses an email reset code. No phone fields or phone-linking step are
shown. Preserve existing customer IDs, credits, history and sessions.

### ONLINE-STORE-2 — Merchant Homepage draft (2026-12-07)

An authorized Store user opens Online Store for the selected Store, selects a
Homepage section in the editor sidebar or live preview, edits its content and
saves a draft. The user opens Private preview to inspect the saved version. A viewer
without Store settings permission may inspect the draft but cannot save it.
Concurrent edits require a reload before overwriting a newer version. No
customer can visit this draft as a public website.

### CUSTOMER-MOBILE-32 — Scan a Store garment (2026-12-02)

From the app scanner, a customer scans a product barcode and sees its image,
name, Store, price and optional description; the barcode is not repeated as
visible text. An inactive product still shows these details, with Try-On marked
unavailable. A matching active Store visit sponsors eligible Store products;
the customer scans the Store QR once, then can scan multiple product barcodes
until that three-hour visit expires. The QR itself does not rotate. Without a
matching active visit, **Try this on** clearly offers personal-credit Try-On
without requiring a Store QR. Replacing an existing session requires an
explicit payer confirmation. After a successful Try-On, My Looks keeps the
product name, Store, price and SelfX barcode with the result.

## Human session expiry (2026-11-28)

Human web/mobile logins use DigitalTag timing defaults: 24 hours before idle enforcement, 15 minutes inactivity thereafter, and a 30-hour hard maximum. All three are backend env-configurable. Access and refresh both enforce server session validity; background traffic never counts as activity. Migration, client navigation, tests and rollout requirements are defined in [HUMAN-SESSION-POLICY.md](HUMAN-SESSION-POLICY.md). This supersedes earlier human session expiry and delayed access-token revocation behavior. Device and integration authentication are unchanged.

### OUTFIT-PLANNER-1 — Private scheduled outfits (2026-11-26)

Add the approved weekly planner beside Wardrobe photo import. Customers choose a
date and 1–20 existing private garments, with optional occasion/notes, and can
edit, move or delete multiple scheduled outfits per day. Persist privately to the
account with date-only semantics, ownership checks, bounded reads, stable retry
IDs and optimistic versions. Deleted garments become unavailable without image
copies; account deletion removes schedules. Scheduling spends no credits and
does not change Try-On generation, retention or the Looks/Wardrobe credit controls.
Apply the new database migration and deploy the API before the mobile release.
See OUTFIT-PLANNER-1.md for contracts, privacy, verification and rollout.

### CUSTOMER-WARDROBE-2 — Compact browsing and garment viewer (2026-11-26)

Use Home's compact credit control only in Wardrobe. Looks retains its original
credit strip, Plans action and existing low-balance visibility rule.
Wardrobe opens private clothes directly, with Favourite products behind the heart
beside search; remove the My clothes heading, subtitle and secondary tab strip.
Private garment details use a rounded, zoomable image, horizontal paging and
synchronized selected thumbnails, metadata and actions. Preserve filtered order
and bounded page loading. Put Edit/Delete in the overflow menu and Try it on
directly below details; model selection remains in the existing Try-On flow.
This is a mobile UI update; API, schema, storage, retention and billing are unchanged.
See CUSTOMER-WARDROBE-1.md for details and verification.

### CUSTOMER-WARDROBE-1 — Private saved garments (2026-11-26)

Implement the user-approved personal Wardrobe in Saved, with multi-photo import,
camera, the existing crop editor, per-item review, category/search, edit/delete
and one-garment personal Try-On. Favourite catalog products remain separate.
Wardrobe originals stay private until deleted; processing copies retain seven-day
expiry and mobile generated results retain 30-day expiry. Delete my photos and
account deletion include saved wardrobe images and metadata. Upload retries use
customer-scoped UUIDv7 identity plus request/image fingerprints. No outfit builder,
AI classification/removal, calendar, new pricing or Store sponsorship changes.
See CUSTOMER-WARDROBE-1.md for migration, verification and rollout.

### CONTENT-REPORTS-2 — Customer report submission (2026-11-24)

From a completed result or saved-look details, open Report, choose a reason,
optionally comment and submit. Confirmed submissions reach the platform review
queue; failures retain input for retry. See `CONTENT-REPORTS-2.md`.

### CONTENT-REPORTS-1 — Platform report review (2026-11-23)

Authorized platform staff open Content Reports, filter/paginate reports, inspect
the reported generated result while available, and save status and internal
notes. The next mobile phase will submit the customer's reason and optional
comment through the new owned-result API. See `CONTENT-REPORTS-1.md`.

### Customer signup/reset feedback and code limits (2026-11-15)

The user approves explicit customer account-existence feedback for signup and forgot password, accepting that it reveals registration status. Signup/verification and reset each allow five requests per email per 15 minutes, with a 60-second cooldown and existing IP/guess protections. Rejections return explicit errors and preserve earlier proofs/codes. See docs/CUSTOMER-AUTH-CODE-FEEDBACK.md; this supersedes earlier generic-response requirements for these flows only.

### Public customer account deletion (2026-11-13)

The approved customer-only public deletion page and verified email-code pathway are documented in docs/CUSTOMER-ACCOUNT-DELETION-WEB.md. Reuse existing deletion/anonymization and media cleanup; keep merchant/staff boundaries and mobile reauthentication unchanged. Deletion codes use a separate purpose, durable rate limits and explicit confirmation. Retained-record deadlines require product/privacy confirmation; deployment and public acceptance remain release checks.

### CUSTOMER-MOBILE-28 — Separate sign-in methods (2026-11-01)

Returning customers choose Email for email/password sign-in or Mobile (OTP)
for phone verification. Email never asks for a phone number; Mobile never asks
for an email or password. After requesting a mobile code, customers enter it in
the existing Firebase verification flow. Google/Apple and signup remain
separate existing options. The sign-in header uses one clear fashion image with
SelfX branding and a language control.

### CUSTOMER-MOBILE-27 — Browse by saved interest and start Try-On from a card (2026-11-01)

Home initially selects the customer's saved Men or Women interest. Customers can
switch to All or another category at any time. Search and sort the sample
collection, then choose Try it on directly from a product card to continue
through the existing consented flow with that product selected.

### CUSTOMER-MOBILE-26 — Sign in and update avatar (2026-11-01)

Returning customers can choose password sign-in or Mobile OTP. OTP sign-in
requires a verified phone already linked to the customer account; Firebase
verification completes before SelfX issues its own session. Customers can
replace either saved avatar photo from Me → My avatar. New Try-Ons use the
current saved full-body reference; changing a photo within one Try-On affects
only that session.

### CUSTOMER-MOBILE-25 — Leave payment (2026-10-30)

The customer chooses Leave payment and confirms. SelfX checks PhonePe, requests
Dynamic QR cancellation for an unpaid attempt, and closes the payment sheet only
after cancellation or a terminal payment result. A cancelled attempt permits a
new purchase immediately. A payment already completed grants credits once.
When cancellation is uncertain, the current attempt stays pending and the app
explains why retry is still blocked. Older Standard Checkout attempts can be
left visually but cannot be presented as cancelled.

### CUSTOMER-MOBILE-18 — Demo selection and saved results (2026-10-28)

The customer opens a full-width demo product image, then chooses a relevant demo model or Upload my photo. Without an explicit model or upload, the saved full-body photo is used automatically when available. Photo upload occurs only after Try-On consent. The customer can View or Download each result from My Looks; a low personal-credit balance links to Plans & credits without promising a paid purchase flow.

### CUSTOMER-MOBILE-17 — Product-first entry and Try-On tab (2026-10-28)

After sign-in, Home opens on products. The separate Try-On tab starts a consented session, defaults to the saved full-body photo when available, accepts one-off person and garment photos, and generates through the existing credit or Store payer flow. Store sessions choose a Store product from Home. The photo previews and generation action fit in the standard phone viewport.

### CUSTOMER-MOBILE-15 — Shared demo collection (2026-10-28)

After sign-in and setup, Home displays demo outfits. A customer opens an outfit, chooses My Avatar or a demo model, accepts photo-processing consent, and generates using personal credits. In the fitting room, they can replace the person photo or demo garment for this Try-On alone. A Store QR session continues to show its Store's catalog instead. See `CUSTOMER-MOBILE-15-DEMO-CATALOG.md`.

### CUSTOMER-MOBILE-14 — Interests and saved avatar (2026-10-28)

Incomplete authenticated accounts select interests, then capture/upload selfie and full-body photos or skip photos. Account-level completion prevents replay on later logins/devices. Me → My avatar edits interests/photos. Each new Try-On defaults to a full-body reference copy; changing that session photo preserves the reference. See `CUSTOMER-MOBILE-14-AVATAR.md`.

### CUSTOMER-MOBILE-12 — Google linking and editorial welcome (2026-10-28)

An eligible Google sign-in automatically opens the customer's existing verified account. Ambiguous email ownership, conflicting Google subjects and pending accounts retain additional verification; suspended/deleted accounts cannot be activated. First launch uses the new editorial welcome cover. See `CUSTOMER-MOBILE-12-GOOGLE-AUTO-LINK-COVER.md`.

### CUSTOMER-MOBILE-11 — Email/mobile authentication (2026-10-27)

Start signup with email or number, collect email for verification when needed, then sign in by password or a linked Google identity. Existing customers link Google from Profile after a recent sign-in. Optional SMS verification shows the actual retry timer and sanitized failure diagnostics. See `CUSTOMER-MOBILE-11-AUTH-METHODS.md`.

### CUSTOMER-MOBILE-10 — Reference-led welcome and authentication (2026-10-27)

Welcome Get started opens three information screens; Continue/swipe and Back navigate them. Skip or final Get started saves completion before opening login/signup. Retry local save failures and preserve returning-user session behavior. See `CUSTOMER-MOBILE-10-WELCOME-AUTH.md`.

### CUSTOMER-MOBILE-9 — Compact profile settings (2026-10-27)

Me/settings exposes Log out and the existing confirmed Delete account flow. Profile keeps identity/security preferences and an avatar +; it opens Gallery, Take a photo, Remove photo when applicable, and Cancel. Choosing a photo records the persistent-profile retention version before upload. See `CUSTOMER-MOBILE-9-PROFILE-SIMPLIFICATION.md`.


### CUSTOMER-MOBILE-8 — Native Firebase wiring (2026-10-27)

Phone verification can recheck a previously disabled server capability when the customer retries Send code; only then request SMS after current consent. Notification refresh rechecks server/client readiness and distinguishes missing server setup from missing app configuration. Existing email login and inbox stay available. See `CUSTOMER-MOBILE-8-FIREBASE-WIRING.md`.


### CUSTOMER-MOBILE-7 — Profile and header (2026-10-27)

Header: scanner → selected language → personal credits/Add credits. Me → profile card opens name/photo, email/phone verification, security/password reset, notifications and sign-out/account deletion. Other settings remain under Me. Profile photo selection requires prior consent; onboarding remains for first use without a replay button. See `CUSTOMER-MOBILE-7-PROFILE-HEADER.md`.


### CUSTOMER-MOBILE-6 — Country and account UI (2026-10-27)

Customers select/search a calling country and enter a national number in signup, code login and phone settings. They can edit the default and reuse their choice later. Me → Profile opens a save/cancel bottom sheet; Me → About SelfX shows the installed version with no Licenses section. Firebase activation remains deferred. See `CUSTOMER-MOBILE-6-ACCOUNT-UI.md`.

### CUSTOMER-MOBILE-5 — Email and phone codes (2026-10-27)

Customers may choose Sign in with a code, enter email or an internationally formatted mobile number and verify six digits. New users create an email account and verify it; optional signup phone details remain pending until Me → Phone number verification. Existing users link a phone after recent sign-in, without replacing their account or allowance. See `CUSTOMER-MOBILE-5-OTP.md`.

### CUSTOMER-MOBILE-4 — Customer languages (2026-10-27)

Customers choose a language before sign-in/onboarding or under Me → Language, searchable by native or English name. English is the first-install default; existing account preference loads on sign-in. A successful choice persists and applies without restart; failures restore the prior language. Switching preserves navigation, form state and Try-On context. Arabic/Urdu use RTL while names, images, codes and account identifiers remain unchanged. See `CUSTOMER-MOBILE-4-LANGUAGES.md`.

### CUSTOMER-MOBILE-3 — Customer services and distribution (2026-10-26)

Customers open Me for support email/copy fallback, Terms/Privacy, look-ready inbox and App updates. Inbox works without Firebase. Phone alerts require explicit permission after configuration. A notification opens only an owned, unexpired result. Android updates offer a newer published compatible customer APK and require browser download/Android approval. Platform managers choose Kiosk or Customer mobile releases; merchant downloads stay kiosk-only. See `CUSTOMER-MOBILE-3-SERVICES.md`.

### CUSTOMER-MOBILE-2 — Working Try-On, free trial and Store QR (2026-10-26)

After four skippable image-led slides and existing verified email/OAuth sign-in, the customer sees actual trial credits. Explore Try-On, My photo and Your outfit open consent, then camera/gallery selection, upload, generation and the saved result. Saved shows results/available original outfit photos, expiry, download and early delete. Plans opens the real free-trial balance. Scan Store QR opens that Store catalog and clearly names the Store as payer; eligible product generation uses Store allowance only. A QR rescan cannot reset the daily customer/Store limit. Leaving Store mode returns to personal allowance. Restarting the app restores active generation status; retries reuse a request ID.

### Dashboard sidebar switch and mobile metrics (2026-10-25)

Opening Dashboard goes to Business by default. Eligible platform users turn on the sidebar toggle to view Mobile; the label slides to Mobile Dashboard, its page heading agrees and its own date filter/refresh/export operate on customer aggregates. Turning it off or clicking the label returns to Business. Store users retain the existing Business dashboard with no mobile toggle; the mobile page is not mounted during Store impersonation. Failed requests show an actionable error and no stale counts. An enabled empty customer database shows real zero values; a disabled backend shows activation guidance and unavailable values. Future-generation/payment/Store-QR sections explain that their services are not connected.

### CUSTOMER-MOBILE-1 — Customer account journey (2026-10-25)

First launch opens four app introduction slides with Skip, even without network access. Continue/Skip persists completion and opens sign-in once the API is reachable. Existing users choose email/password, Google or iOS Apple. New users choose Create account, accept the current Terms/Privacy policy and submit name/email/password or an available OAuth provider. Email signup requires the emailed eight-digit code on the same registration attempt, then returns to sign-in. Unknown email and wrong password produce the same safe message; no automatic account lookup or merchant account creation occurs. An existing provider account with the same email is not silently linked.

Forgot password requests a generic email response and opens code/new-password entry. Successful reset invalidates all customer devices. Home/Saved/Me are protected by a live customer session. Me supports profile name, notification preference, recovery/security, sign-out/current or all devices, and account deletion with explicit confirmation and reauthentication. Legal/support links use configured HTTPS destinations; preview copy is not final legal publication.

Future Saved shows outfit plus generated result with a 30-day mobile-result expiry and earlier deletion. No image is collected in this foundation. Original photos keep the seven-day maximum. Future Store QR enters an explicitly identified sponsored session: only its eligible Store catalog and Store allowance apply, with no personal-credit fallback. Personal mobile purchases remain separate from Store billing.

### Commerce merchant recovery and payment journey (2026-10-25)

Shopify merchants can leave the app while catalog reconciliation continues, inspect sync results, retry, disconnect and reconnect the same SelfX Store. Eligible products reveal Try it on after a successful availability check. In Plans, choose an existing SelfX plan, specify a spending cap for usage pricing, and approve Shopify's native charge screen. SelfX verifies approval server-side. Subsequent paid plan changes remain scheduled until renewal; the current allowance continues until then. Cancellation stops paid access, and paid approvals must be cancelled before disconnect/archive/permanent deletion. WooCommerce merchants set per-browser day/week/month allowances and a monthly website allowance in WooCommerce > SelfX; safe error text explains recovery. No Change Store journey is added.

### Shopify returning anonymous visitors (2026-10-25)

A customer launches Try-On from Shopify and their browser opens SelfX directly. SelfX establishes or reuses its anonymous browser marker before accepting photos. Returning through another product in the same Store retains usage; another Store has independent usage. Customers keep the existing consent/photo/result/return journey without mandatory login. A mismatched or incompatible old launch asks the customer to return to the product page and launch again.

### COMMERCE-TRYON-2 — Try-On-only website integrations (2026-10-23)

Merchant connects Woo plugin with a new two-scope token and syncs public product/image URLs and category names. Active imports with an image default to Try-On enabled; the merchant can disable them in SelfX. Clearly non-clothing categories receive a message asking the customer/store to confirm the item is a garment before trying it on. Customer selects Try it on on the original product page, accepts consent on SelfX, uploads/takes a photo, generates and views/downloads the result, then returns to that product page. Website size/color/purchase flows remain on the website. Assigned kiosks show one imported product with Try-On, no native buy action or website price. Native products retain their purchase experience.

### WOO-1 — Website catalog to Store/kiosk sync (2026-10-22)

An authorized user registers the website's canonical home URL under Integrations → WooCommerce, downloads the plugin and generates a catalog-only token shown once. In WordPress, upload/activate the ZIP and connect under WooCommerce → SelfX. The plugin verifies the Store then queues initial sync. Active imports with an image default to Try-On enabled for assigned kiosks; the operator can disable them in SelfX Products. Website edits/deletions sync in the background while preserving the Store's eligibility choice. Token revocation/disconnection stops access; the local WordPress disconnect retains remote catalog data. Purchase and website Try-On integration are separate follow-up work.


### MAIL-2 — Automatic templates and controlled outgoing mail (2026-10-22)

Superadmin opens Mail Settings, selects Edit configuration, confirms the impact, changes SMTP fields and saves or cancels to relock them. They select an automatic template, edit subject/body using listed variables, preview sample values and Save. Restore default changes the draft for review before saving. Custom Email can load the reusable custom draft, accept recipient/subject/message and queue a one-time send. History shows pending, skipped, failed or SMTP-accepted status. Store events send after commit; only server-verified production purchases generate paid notifications, with separate staff-review wording when stock/duplicate payment review is required.


### ROLES-3 — Restore shared defaults and configurable Staff grants (2026-10-22)

An authorized Platform role manager selects Store Staff or Store Admin, changes allowed checkboxes and saves globally. Staff can receive additional Store administration/integration permissions through this controlled workflow. Store users retain only their own memberships and cannot edit shared maps. Later revocations survive onboarding and restart.


### PRODUCTS-EDITOR-1 / SHOPPING-3 — Product options and kiosk purchasing (2026-10-21)

Authorized product managers open a page, edit details and size/colour combinations, optionally upload one image per colour and save. Viewers see values without mutation controls. The kiosk customer sees one product, tries it on regardless of stock, then chooses Buy This Look. Available colour/size options select the preview and unit price; unavailable combinations cannot be added. The customer can add several options/products to the session cart, review tax/total, reserve stock and scan the payment QR. Uncertain outcomes retain the same order/attempt; expired QR disappears. Verified payment displays collection guidance; PAID_REVIEW directs the customer to staff with the order reference. Ending a customer session hides purchase details while durable orders remain available to authorized Store staff.


### PRODUCTS-RBAC-1 — Product viewing after management revocation (2026-10-21)

Store Admin and Staff initially manage products. When an authorized Platform role
manager revokes products.manage from a shared role, assigned users keep their
permitted product viewing but no longer receive Add/Edit/Delete, status/type,
imported eligibility, sync or stock editing controls. View Stock & Pricing opens
a text-only summary. Refresh resolves updated permissions; a denied write also
removes stale editing actions. Restoring the shared grant restores management.

### BILLING-STORE-1 — Merchant billing usage (2026-10-21)

A Store user opens Usage & Billing and sees its own account, plan, credit history,
usage totals and Your Kiosks. There is no Top Stores comparison or AI provider
table. Global Platform usage retains Top Stores and kiosk Store ownership;
selecting a single Store removes the redundant comparison and ownership column.

### AI-PRIVACY-1 — Usage and Try-On presentation (2026-10-21)

Platform and Store users review SelfX session, generation and download totals,
with relevant Store/kiosk/product/channel breakdowns. Neither Usage & Billing
nor Developer / API offers an AI provider/model table. Garment and Jewellery Lab
users receive SelfX run status/results without vendor identity. Failures provide
SelfX retry or image guidance rather than vendor setup details. Operational staff
investigate provider attribution through backend diagnostics. This supersedes
older user journeys that displayed AI provider/model usage.

### APPS-1 / REGIONAL-1 — Release and account journeys (2026-10-21)

Any authenticated dashboard role opens Apps & Downloads to see and download
published app APKs, or copy a short-lived secure download URL. Authorized
Platform users can view release history. APP_RELEASES_MANAGE users start from an
empty catalog with Add App, choose a built-in app or create/select a companion
app, then upload a signed APK with optional release notes. SelfX reads version,
build number, architecture and minimum Android version from the APK. Each APK
appears as its own card. First companion-app upload pins its package and signer;
future uploads must match. The manager reviews derived metadata and confirms
Publish. Set recommended selects the current download for that app and
architecture. Retire removes a release from new downloads but preserves history.
A replacement is a new version upload, rather than overwriting a previously
published binary. Store operators may also open Kiosks > Download Kiosk APK when
their kiosk permissions and Store plan allow it.
Every signed-in user can open Account & Regional Settings from the account menu,
choose timezone and date/time formats, preview and Save. The same preferences load
on the next session/device; editing them does not change Store or kiosk schedules.

### AUTH-GOOGLE-1 / DEV-PLATFORM-1 (2026-10-20)

When configured, Login and Create account show Continue with Google. A linked
Google identity opens the same permitted SelfX workspace as password login. An
unknown identity on Login is directed to Create account; Google signup creates
the normal Store/owner/Starter trial once. An existing unlinked email returns to
Login with an explanation: enter that SelfX account's password to connect Google.
Wrong-account, expired, changed-credential or conflicting links do not merge users.
Cancellation/failure permits retry and preserves validated continuation where
available. Suspended users/Stores are not reactivated by Google sign-in.

Platform users with Developer API permissions retain cross-Store key, usage and
webhook administration. Store users can open Developer / API only when their
active Store plan includes `PUBLIC_API` and their shared Store role grants
`developer_api.view` or `developer_api.manage`. Store Admins
with manage permission can create/revoke keys and manage webhooks; view-only
roles see configuration and usage without write controls. Every Store operation
is scoped server-side to the authenticated current Store. Existing keys stop
working if the Store loses the plan feature or becomes inactive.

### PAYMENTS-1K — Configure only available gateways (2026-10-20)

SelfX administration controls Available to Stores in the full gateway registry.
Store Admin opens Payment Settings and sees only supported enabled gateways, or
a clear no-gateways-available message. Setup/Edit and future-checkout selection
remain permission controlled. Refresh after a policy change hides or restores
the card without deleting the saved account or payment history. The routine
INR 1 verification workflow is removed from this page; historical verification
remains retained. Player APK payment integration is a separate implementation.
This supersedes earlier Store planned-card and verification-panel journeys.

### ROLES-2 — Edit a role once for every Store (2026-10-19)

An authorized Platform administrator opens User Management > Roles, selects any
of the five role types, searches its grouped permissions and saves. A Store role
save applies across every Store with that role; there is no Store selection.
Store Admin viewers see shared definitions read-only and continue to assign Staff
only within their own Store. Changes affect the next protected request without
new login. Impersonation cannot open or mutate global role policy; compatibility
reads remain target-Store scoped. This supersedes ROLES-1 Store selection,
merchant permission editing and Store-limit management.

### PAYMENTS-1I — Simplified account maintenance

Identify the gateway by its larger logo and choose Edit or Delete. Edit shows
the existing account identifiers and placeholder dots for its saved secret.
Leave the secret untouched to keep it, or type a replacement. Setup has an empty
required secret. Scroll account details while the header and save actions remain
visible. Payment verification and history remain a separate section below cards.

### PAYMENTS-1H — Maintain a Store payment account

Store Admin sees gateway cards and configured/on/live-verified counts. Set up
opens a wide account modal; Edit prefills account identifiers and leaves the
secret blank. Blank Salt Key keeps the saved key. Save unchanged details without
losing verification; changed details require re-verification. Turn off to retain
credentials without selecting the account for future checkout. Delete configuration
opens one confirmation modal and removes the active setup/selection only after
confirmation. Retain saved history and late payment verification. A later new
setup starts unverified. Read-only staff see safe status without edit/delete access.

### PAYMENTS-1G — Verify a Store's production merchant account

Store Admin saves production credentials, then sees Generate INR 1 live
verification QR once SelfX has configured the provider-confirmed connection and
enabled live verification. Explain that paying transfers real money to the saved
merchant. Open the QR/result popup immediately, preserve the verification in
history, and show status and callback receipt separately. Older UAT results keep
their UAT labels even after production credentials are saved. Reopen an active
verification; after expiry, a new verification can be generated. Passing does not
enable customer checkout. Missing endpoint confirmation remains an explicit setup
prerequisite, not a fabricated successful QR or provider/account verification.

### PAYMENTS-1F — Reopen active QR or generate after expiry

Generate reopens an unresolved test until its QR deadline. After that deadline,
the same action opens a fresh test QR. Closing/reopening and historical status
checks remain available; expired tests keep checking for late confirmation. A
network-error retry retains its request key and does not become a new test.

### PAYMENTS-1E — Generate and resume a Store QR test

Store Admin clicks Generate test QR and immediately sees a generating popup. A
usable QR appears with its remaining lifetime; payment confirmation is shown in
that same popup. If no usable QR was obtained, display the recorded reason and
allow checking the same test. A lost browser request offers Retry same request,
retaining its key. Close and later Open test resume the persisted test; closing
does not cancel it. Once the QR expires, hide it and continue confirmation rather
than claiming failure. Verified success/failure and callback receipt remain
separate facts. Historic discarded responses cannot be recovered; checking an old
unknown test records a new status diagnostic where possible.

### ROLES-1 — Review and edit scoped role permissions

Superadmin opens User Management > Roles and sees one Role Registry containing
Platform Superadmin, Platform Admin, Store Admin and Store Staff,
without separate scope tabs. Select any role to show its permission checkboxes;
the selected role has a clear border and highlight. For Store roles, select an
active Store. Platform/Store labels keep each role's scope explicit. Review the
assigned-user count and permission groups, search as needed, and save authorized
changes. Superadmin can separately configure that Store's permission limit.

Store Admin opens the same page, sees only accessible Stores, reviews their own
Admin role read-only and adjusts Staff operational access. Delegated platform
viewers/managers receive read-only or editable controls from their effective
permissions. A successful save updates effective access; stale edits require a
reload. Staff do not gain user/role administration. Impersonation permits only
target-Store reads and never permission changes. Account-to-role assignments
remain in the Users editor.

### PAYMENTS-1D — Store Admin connects and tests PhonePe

Store Admin signs in and opens Payment Settings directly from the sidebar. They
configure an enabled gateway using their own merchant account details, then select
it for future checkout. Secrets are entered afresh for full replacement and are
never read back. Confirmed UAT Dynamic QR access allows generating a fixed INR
1.00 test QR with the provider's supported test tooling. Open test resumes the
same saved test; uncertain starts retain their retry key. Check payment status
asks the provider rather than manually marking success. View payment result and
callback delivery separately. Credential replacement shows Not tested for the
new configuration while older tests remain inspectable. Platform tests never
verify a Store account. Live payments remain unavailable after UAT success.

### KIOSK-STORE-1 — Stores connect their own devices

Store Admin signs in, opens Kiosks and enters the six-digit code displayed on
the physical device. The server links it directly to the current Store without
an assignment selector. Authorized Store users configure it or activate/deactivate
it; Admin can unpair/remove it. An unpaired record uses Pair again to retain its
Store assignment and identity. Another Store cannot claim its installation using
a fresh pairing code while that record remains linked. Platform users administer
merchant accounts rather than products or devices; impersonation alone does not
unlock these operations. Product support described below now requires actual
Store membership and permission, rather than platform authority.

### CATALOG-STORE-1 — Browse the Store's products

Store Admin and Staff sign in and open Products -> Garments or Jewellery. They
see products linked to that Store, including migrated items, and can add the
first product to an empty catalog when allowed. Read-only users can browse but
cannot edit. Product and stock work uses Store permissions. Platform users use
explicit authorized Store detail/support context rather than a standalone catalog.
Assigned kiosks synchronize only that Store's eligible products; an empty Store
stays empty. After deployment refresh kiosk catalogs online to replace legacy caches.


### USERS-4 — Create a Store login from Edit Store

Superadmin opens Edit Store for an active Store without a linked Admin, chooses
Create new account, enters full name, login email and password, then chooses
Create Store Admin account. Contact email prefills the independently editable
login field. Success reloads the linked admin and explains how to sign in.
An existing email offers Find existing account, opening inline assignment with
that email as the search. No credentials are replaced or email sent automatically.


### USERS-3 — Edit a Store's admin login

Superadmin opens Edit Store and selects a linked Store Admin account. They edit
Admin login email and choose Save login email; shared accounts require an
acknowledgement. The account uses the new address for login/recovery and must
sign in again. Store profile fields use the separate Save Store action.
To add an admin, choose Assign existing account, search/select the actual login
account, type the exact Store name and assign it. Existing admins retain access.
An ownerless Store uses the same explicit assignment UI. Errors remain in the
single popup; ordinary Store administrators retain profile editing only.


### USERS-2 — Delete users and permanently remove a Store

Superadmin opens User Management -> Users, reviews identity/Store links and
selects Delete. The confirmation explains soft versus hard deletion and requires
the login email. Deleted Store-associated users remain available through the
Deleted users filter with their original details. Deletion history shows retained
snapshots for permanently removed accounts. Protected Superadmins cannot be
removed here. If the target is the last active Store Admin, assign a replacement
before deleting. Store Admin removes ordinary Staff from the Store staff list;
another Store's links and platform identity remain unaffected.

Superadmin can separately choose Archive Store or Delete permanently. Archived
Stores are available through the Archived filter. Permanent deletion requires
the exact Store name and explicitly explains business data and exclusive-user
removal. The Store disappears after commit, and audit context remains available.
Its physical kiosks stay in the fleet, revoked and unassigned.


### USERS-1 — Find, edit and link an account

Superadmin opens Access Control → Users, searches the actual login email and
opens Edit. One modal edits account details and separate platform/Store access.
Existing memberships remain unless explicitly edited; archived Store links are
visible and read-only. Adding a Store requires choosing its operational role(s).
For an ownerless active Store, the administrator instead selects Assign first
Store Owner, types the Store name and executes that explicit action. It grants
owner membership plus Store Admin RBAC without changing other Store links or
products. Login email/password changes require the affected user to sign in
again. Ordinary edits cannot change protected Superadmins or transfer ownership.

### MAIL-1 — Email and password recovery

Superadmin opens Platform Settings -> Mail Settings, saves SMTP/sender details and
sends an explicit test to a chosen recipient. The saved password stays hidden;
blank keeps it. The page distinguishes configured, enabled, SMTP-accepted and
failed states. Saving changes clears the previous test result.

Users open Forgot password, enter login email and receive the same generic
acknowledgement. Eligible users receive a 15-minute link, open Reset password,
enter matching passwords and return to normal sign-in. Expired/used/missing links
offer a fresh request. Success invalidates old sessions and queues confirmation,
while Store ownership, products and role assignments remain unchanged.

### PAYG-1 — Store postpaid journey

A platform pricing manager creates a Pay as you go plan, sets currency and price
per successful credit, and assigns it during Store creation or through the Store's
Change plan action. Existing Stores include only verifiable uncharged successes
in the current cycle. The Store can generate without a prepaid balance. The
billing dashboard shows successful credits, imported historical credits, the
cycle's rate, UTC boundaries and an estimated generation charge. Failed attempts
and retries do not add credits. Updating a rate preserves the current cycle's
terms. Cycle-end invoicing and delivery follow in a separate milestone.

### PAYMENTS-1C — Platform gateway testing

An authorized platform admin opens Payment Gateways, toggles Store availability
and selects PhonePe Set up & test. They save a separate confirmed UAT account,
generate a fixed INR 1.00 test QR, exercise it with PhonePe test tooling and inspect
verified status and callback delivery separately. Existing tests can be reopened
after leaving the page or restarting the backend. Replacing credentials preserves
old test history and resets the current account to Not tested. Read-only platform
viewers can inspect safe history but cannot access QR data or change setup.
Store onboarding and merchant checkout continue using each Store's own account.

### PAYMENTS-1B — Confirm an order payment and resolve stock

Backend test journey: checkout creates a five-minute order hold; the authenticated
kiosk session starts one PhonePe UAT attempt and receives its QR data. A replay
returns the same attempt. Verified provider status leads to Paid with stock
allocated, verified failure permits retry before expiry, and unknown status keeps
confirmation pending. The APK screens are not connected in this stage.

Staff open Orders & Tax → View order to see payment attempts, test environment,
safe provider reference, confirmation status and paid time. Authorized staff can
check status; this asks the provider and never manually declares success. After
an expired hold, a paid order lacking stock shows staff action needed. Staff
replenish/update actual stock and Retry stock allocation. Duplicate payments
remain flagged for staff refund resolution even after stock is recovered. A
revoked kiosk or ended customer session cannot lose a successful payment.

### PAYMENTS-1A — Configure a merchant gateway

An authorized platform admin opens Platform → Payment Gateways and makes
PhonePe configuration available. Other named gateways remain Planned until
their connectors are implemented. Each Store opens Payments, enters its own
PhonePe details and chooses the known environment or Not confirmed yet. Saving
shows Verification pending. A Store may select its configured gateway for
future checkout; selection applies across its kiosks. It may clear selection.
Platform disabling availability retains configuration but blocks new selection.
No payment is created, tested with a real account, or marked paid in this stage.
Support impersonation may inspect safe metadata but cannot replace credentials.

### SHOPPING-2 — Store order and tax management

Authorized staff open Store → Orders & Tax to configure tax mode/default rate,
inspect paginated order history, search an order reference, inspect original line
items/totals and cancel an unpaid order with a reason. View-only staff cannot
save settings or cancel. Tax edit conflicts require a reload. Product-specific
rates are managed in Stock & Pricing; blank inherits the default and zero is exempt.

Backend customer-session flow (APK connection deferred): choose variants and
quantities → cart/quote → review current total → checkout → five-minute unpaid
reservation → cancellation or automatic expiry. Stock is not held while browsing
or editing the cart. Different kiosks compete against the same available stock.
Catalog/tax changes require review before checkout; existing orders keep snapshots.
No payment, receipt or collection journey is enabled in this milestone.

### SHOPPING-1 — Configure native Store stock

1. Authorized staff open Store → Products → Stock & Pricing on an existing product.
2. Choose no options, sizes only, colours only or sizes and colours.
3. Enter one row for each stocked option, including zero for unavailable options.
4. Choose constant product pricing or optional variant price overrides. Base price
   and currency remain in Edit Product; blank overrides inherit that price.
5. Enter a change reason and save. The same quantities serve every Store kiosk.
6. If another staff member saved first, explicitly reload and reconcile edits.

View permission allows inspection; update permission allows mutation. Imported
products explain that stock/pricing remains with the external shop. Zero stock
does not remove a product from Try-On. Products without setup remain unconfigured.
Orders, payment QR, printing and staff collection are later journeys; the kiosk
Buy action remains disabled in this milestone.

This is a living document.

The contents represent the currently approved product/design/technical baseline
and may be updated as implementation, testing, business requirements, provider
capabilities, or operational requirements evolve.

Material changes must:

1. be intentional;
2. remain consistent with related project documents;
3. update affected documentation;
4. include required database migrations/API changes/tests where applicable;
5. not silently invalidate already deployed behavior.

# SelfX Virtual Try-On

## User Journeys & System Flows

**Version:** 1.0  
**Status:** APPROVED BASELINE  
**Document:** `03-USER-JOURNEYS.md`

---

## Store Onboarding Policy Update - 2026-09-17

Current Store onboarding supersedes older pending-activation journeys below:

1. Authorized platform administrator opens Stores and selects Add Store.
2. The Create Store page collects Store details, active plan and owner login.
3. Administrator reviews the live summary and submits once.
4. SelfX atomically creates the ACTIVE Store, owner membership and assigned plan.
5. Administrator lands on View Store; the owner can sign in immediately.

Self-service signup used for Shopify also creates an ACTIVE Store with Starter.
No separate activation step is needed. Existing-email conflicts use controlled
membership linking instead of password replacement. Plan/permission restrictions
and platform suspension remain applicable. Legacy application review is unchanged.

## STORE-1 Journey Addendum

**Status:** UPDATED

New Store management journeys use the hierarchy:

```text
SelfX Platform
→ Store
→ Kiosks
```

### SelfX Super Administrator — Store Management

Preconditions:

- The user is authenticated as an authorized SelfX platform administrator.

Main flow:

1. Administrator opens Stores.
2. Administrator creates a Store with name, slug and optional contact/location
   profile.
3. SelfX stores the merchant tenant internally and returns it as a product
   Store.
4. Administrator opens the Store Dashboard.
5. Administrator reviews Store status, kiosk counts and Store-owned kiosks.
6. Administrator may edit Store profile details, deactivate/reactivate the
   Store, pair a kiosk or configure a Store-owned kiosk.

Alternate flows:

- Duplicate Store slug returns a conflict.
- Unauthorized platform user is denied before Store mutation.
- Inactive Store remains visible but cannot receive new kiosk pairing or
  assignment.
- A kiosk from another Store is not accessible through nested Store kiosk
  routes.

End state:

- Store details remain durable.
- Store-owned kiosk assignment and configuration remain intact.
- Product UI uses Store terminology.

---

## RBAC-1 Journey Addendum

**Status:** UPDATED

### SelfX Platform Administrator — Store Users and Roles

Preconditions:

- The actor is authenticated and has the required SelfX platform permission for
  Store user or Store role administration.
- The target Store exists.

Main flow:

1. Administrator opens a Store dashboard.
2. Administrator opens Store Users or Store Roles.
3. Administrator may add an existing SelfX user to the Store, activate/suspend
   a Store membership, assign Store roles, create custom roles or update custom
   role permissions.
4. SelfX validates every role assignment server-side against the same Store.
5. SelfX writes audit records for Store role and Store membership changes.

Alternate flows:

- Missing platform permission returns forbidden before mutation.
- Unknown email returns `EMAIL_INVITATION_FLOW_DEFERRED`.
- Cross-Store role assignment is rejected.
- System Store roles cannot be deleted or have their permission maps changed.
- A suspended membership, inactive Store, inactive user or inactive role loses
  Store capability on the next protected action.
- Store users cannot use Store role names or request bodies to obtain platform
  authority.

End state:

- Store membership and role assignments are durable, Store-scoped and auditable.
- The actor's effective Store permissions reflect the current database state,
  including role removal, permission removal and membership suspension.

---

## RBAC-2 Journey Addendum

**Status:** UPDATED

### SelfX Superadmin — Global Access Control

Preconditions:

- The actor is authenticated as protected SelfX Superadmin.

Main flow:

1. Superadmin opens Access Control in the SaaS application.
2. Superadmin reviews the read-only global permission registry.
3. Superadmin creates or updates configurable Platform roles using
   Platform-applicable permissions.
4. Superadmin assigns configurable Platform roles to existing SelfX users.
5. Superadmin opens a Store and updates the Store permission ceiling.
6. Store role editors can only select permissions currently granted to that
   Store.

Alternate flows:

- Protected bootstrap Superadmin users cannot be changed through normal role
  assignment.
- Unsupported permission codes are rejected as controlled validation errors.
- Store grant changes require Superadmin access-control authority.
- Cross-Store role and membership mutations remain rejected.

End state:

- Platform access and Store delegation are controlled from one global
  permission registry.
- Revoked Store permission grants disappear from effective Store access on the
  next protected request.

---

## 1. Purpose

This document defines the major end-to-end user and system journeys for the SelfX Virtual Try-On platform.

It explains:

- who starts each journey;
- what must already be true;
- the normal flow;
- important alternate/failure flows;
- the expected end state.

This document does not define detailed UI layouts, component styling, database tables, or implementation tasks.

Those belong in:

- `04-UI-UX-FLOW.md`
- `05-DATABASE-SCHEMA.md`
- `06-IMPLEMENTATION-PLAN.md`

---

## 2. Journey Principles

All journeys must follow these platform rules:

- All clients use the SelfX backend.
- Customers may perform basic Try-On anonymously.
- Customer authentication is required to save and later access Try-On history.
- Customer images and generated Try-On images follow the approved 7-day retention policy.
- Organizations and stores remain tenant-isolated.
- Kiosks authenticate as devices, not as staff users.
- AI generation is asynchronous and queue-based.
- One normal Try-On uses one active provider attempt at a time.
- Provider capacity overflow is queued.
- Shopify/WooCommerce remain responsible for commerce checkout.
- Kiosk checkout/payment is not part of the initial product.
- QR handoff is used to continue from kiosk to mobile/product destination.
- Staff access is limited by organization, role, permission, and store scope.

---

# 3. Customer Journeys

## 3.1 Anonymous Kiosk Customer — Catalog Garment Try-On

### Primary Actor

Customer

### Supporting Actors

- SelfX kiosk
- SelfX backend
- AI provider
- Merchant product catalog

### Preconditions

- Kiosk is paired to an organization and store.
- Kiosk is online.
- Store has at least one VTO-enabled garment.
- Kiosk configuration and catalog are available.

### Main Flow

1. Customer approaches the kiosk.
2. Kiosk starts a new customer session.
3. Customer is shown the required privacy/AI-processing consent.
4. Customer accepts consent.
5. Customer browses available garments.
6. Customer selects a garment.
7. Customer starts the Try-On flow.
8. Kiosk opens the customer camera flow.
9. Customer positions themselves using on-screen guidance.
10. Customer captures a photo.
11. Kiosk shows a preview.
12. Customer either retakes or confirms the photo.
13. Kiosk requests authorized upload access from SelfX.
14. Customer photo is uploaded to private SelfX storage.
15. SelfX validates the Try-On request.
16. SelfX creates a Try-On record.
17. SelfX checks organization entitlement/quota.
18. SelfX queues the generation.
19. Customer sees a non-blocking generation/progress state.
20. A worker receives the Try-On job.
21. Provider Router selects the allowed provider.
22. Provider adapter submits the generation request.
23. SelfX receives/reconciles the provider result.
24. Generated result is stored privately in SelfX storage.
25. Try-On becomes completed.
26. Kiosk displays the generated result.
27. Customer may:
    - try the same person image with another garment;
    - retake their photo;
    - select the product as an item of interest;
    - finish the session.
28. If the customer selects the product, the kiosk may offer QR handoff.
29. Customer finishes or the session expires.
30. Kiosk clears all customer-specific local session data.
31. Kiosk returns to the idle state.

### Alternate / Failure Flows

- Customer rejects consent → Try-On does not proceed.
- Camera permission/device fails → kiosk shows a recoverable camera error.
- Customer image is unsuitable → customer is asked to retake.
- Provider capacity is full → Try-On remains queued.
- Primary provider is unavailable → approved routing policy may use another provider.
- No fallback is allowed → request remains queued or fails gracefully according to policy.
- Generation returns unrecoverable input failure → customer is asked to retake/change input.
- Internet becomes unavailable before submission → generation cannot start.
- Internet is lost after submission → kiosk recovers the existing Try-On by ID when connectivity returns.
- Session is abandoned → kiosk clears customer data after timeout.

### End State

- Customer sees a Try-On result or a clear failure/retry state.
- Customer-specific kiosk state is cleared.
- Try-On metadata is retained according to policy.
- Original and generated customer images follow the 7-day retention rule.

---

## 3.2 Kiosk Customer — Physical Garment Capture Try-On

### Primary Actor

Customer

### Preconditions

- Kiosk is paired and online.
- Physical garment capture is enabled for the store/channel.
- Camera is available.

### Main Flow

1. Customer starts a new kiosk session.
2. Customer accepts the required consent.
3. Customer selects the physical-garment Try-On option.
4. Customer chooses intended garment scope: Top, Bottom or Full Outfit.
5. Customer adds the garment photo using either the kiosk camera or a phone QR
   upload.
6. Customer confirms or retakes/chooses another garment photo.
7. Customer adds their own model/person photo using either the kiosk camera or a
   phone QR upload.
8. Customer confirms or retakes/chooses another model/person photo.
9. Person and garment images are uploaded through authorized SelfX upload flows.
10. SelfX creates the Try-On.
11. Request is validated and queued.
12. Provider Router selects the provider.
13. Worker processes the generation.
14. Result is stored privately.
15. Customer views the completed Try-On.
16. Customer may retry with another garment/photo.
17. Customer may continue through QR handoff if an associated product/destination exists.
18. Customer finishes.
19. Kiosk clears the session.

### Alternate / Failure Flows

- Garment image is unsupported/low quality → recapture requested.
- Provider rejects the garment/photo combination → customer receives a recoverable explanation.
- Product is not mapped to an ecommerce destination → QR may provide only available product information or be unavailable.
- Connectivity/provider failure → normal queue/retry/failure handling applies.

### End State

Same retention and session-cleanup rules as the catalog Try-On journey.

---

## 3.2.1 Internal Development Tester — CORE VTO-1 Try-On Lab

### Primary Actor

Authenticated SelfX staff/developer tester

### Preconditions

- Staff/admin authentication is available.
- `TRYON_LAB_ENABLED=true` in the controlled development environment.
- `FASHN_API_KEY` is configured server-side for real provider smoke testing, or
  the provider is mocked during automated tests.
- In production web deployments, browser API requests use same-origin
  `/api/v1/*` paths through the web proxy; the Lab keeps multipart uploads on
  the same API path shape.

### Main Flow

1. Tester opens `/app/try-on-lab`.
2. SelfX shows an internal authorized-use notice: "Internal testing only.
   Upload only images you are authorized to process."
3. Tester uploads a local person image and a local garment image in the Images
   section.
4. Browser-side OpenCV.js is lazy-loaded for image-quality preflight.
5. SelfX displays provider-neutral quality metrics, blocking problems and
   warnings.
6. Technical validation blocks only invalid, unsupported, corrupt/undecodable,
   oversized or unsafe uploads.
7. Quality concerns such as blur, exposure, low contrast, low resolution and
   body/garment framing are warnings for uploaded images.
8. If warnings exist, tester may re-upload or choose Proceed anyway. OpenCV
   analysis failure after technical validation appears as an advisory
   analysis-unavailable warning, not an image-invalid failure.
9. SelfX automatically resolves garment intent, garment photo type and the
   balanced interactive generation profile from direct-upload analysis and
   platform policy.
10. If the garment image appears to include multiple clothing areas, SelfX asks
    one focused question: "We found multiple clothing areas in this image.
    Which item would you like to try on?" Choices are Upper garment, Lower
    garment, One-piece and Full outfit.
11. Tester starts Generate Try-On from the Generate Try-On section.
12. Web submits validated multipart input and safe warning, resolution and
    override metadata
   to the SelfX API.
13. SelfX API validates file count, size, MIME type, image signatures and
   decodable dimensions.
14. SelfX creates an ephemeral UUIDv7 lab run ID and submits through the
   provider-neutral adapter.
15. The FASHN adapter maps SelfX values to FASHN `tryon-v1.6`.
16. Web polls SelfX by lab run ID.
17. Tester sees safe current-run telemetry details, including automatic
    resolution source and confidence where available.
18. Tester sees the person image, garment image and generated result or a
    provider-neutral failure state in the Result section.
19. Tester may choose Try Another Garment to retain the person image while
    clearing garment, garment-quality and run state, or New Try-On to clear all
    images, warning overrides and run state.

The Lab retains a collapsed internal Advanced settings area for development
overrides of garment intent, garment photo type and generation profile. This is
not part of the normal customer, kiosk or public API user journey.

For uploaded images, body-region recommendations are advisory unless a
downstream provider or later approved production policy defines a real
technical requirement. Future kiosk/live capture will use OpenCV more strictly
for guided capture readiness because SelfX controls the camera flow.

### Boundary

This is not the production kiosk/customer/public API Try-On journey. It does
not create durable Try-On records, customer consent records, assets,
ProviderAttempt rows, queue jobs, usage ledger entries or 7-day retention jobs.
The absence of a customer-style consent checkbox in the internal Lab does not
change customer-facing consent requirements.

---

## 3.3 Reuse Customer Photo for Multiple Garments

### Primary Actor

Customer

### Preconditions

- Customer has already captured/confirmed a photo in the active session.
- The current customer session has not expired.

### Main Flow

1. Customer completes one Try-On.
2. Customer chooses another garment.
3. SelfX reuses the approved person image from the active session.
4. A new Try-On record is created for the new garment.
5. New Try-On is queued and generated.
6. Customer sees the new result.
7. Customer may repeat this flow for additional garments.

### Rules

- Reuse is scoped to the customer/session unless account-based history explicitly permits another approved flow.
- Reuse must not extend image retention beyond approved policy.
- Another kiosk customer must never inherit the previous customer's image.

---

## 3.4 QR Handoff — Kiosk to Mobile

### Primary Actor

Customer

### Preconditions

- Customer has an active kiosk session.
- A completed or valid handoff state exists.
- QR handoff is enabled.

### Main Flow

1. Customer selects QR handoff.
2. Kiosk requests a handoff token from SelfX.
3. SelfX creates a short-lived opaque handoff token.
4. Kiosk displays a QR code containing a SelfX handoff URL/token.
5. Customer scans the QR using their phone.
6. SelfX validates the token.
7. Customer sees the allowed handoff experience.
8. Depending on the flow, customer may see:
   - product details;
   - selected product;
   - merchant product link;
   - generated Try-On result where allowed;
   - sign-in/save option.
9. If customer wants to save history, they authenticate or create a SelfX customer account.
10. If customer wants to purchase, they continue to the merchant's product destination.
11. Merchant handles checkout/payment.

### Security Rules

- QR must not contain raw customer-image URLs.
- QR must not contain passwords, API keys, or provider data.
- Handoff token must be short-lived and scoped.
- Expired/revoked token must fail safely.

### End State

Customer has securely continued the kiosk experience on their phone without SelfX becoming the merchant checkout system.

---

## 3.5 Registered Customer — Mobile/Web Try-On

### Primary Actor

Registered Customer

### Preconditions

- Customer has a SelfX account.
- Customer is authenticated.
- A participating organization's product is available.

### Main Flow

1. Customer opens a garment/product detail screen.
2. Customer selects **Try It On**.
3. Customer chooses an existing permitted person image or captures/uploads a new image.
4. Customer accepts required processing consent when applicable.
5. Image is uploaded securely.
6. SelfX creates and queues the Try-On.
7. Customer sees generation progress.
8. SelfX completes the Try-On.
9. Customer views the result.
10. Completed Try-On appears in the customer's saved history according to policy.
11. Customer may continue to the merchant's purchase destination.
12. Merchant handles checkout/payment.

### Alternate Flows

- Login session expired → customer re-authenticates.
- Product is no longer VTO-enabled → Try-On option is hidden/disabled.
- Product becomes unavailable → merchant source-of-truth status is respected.
- Try-On fails → retry/retake flow is offered.

---

## 3.6 Customer Registration / Sign-In

### Primary Actor

Customer

### Supported Methods

- Email OTP
- Phone OTP
- Google
- Apple

### Main Flow

1. Customer selects sign in/save.
2. Customer chooses an authentication method.
3. Identity is verified.
4. SelfX resolves or creates the global SelfX customer account.
5. If safe/approved, the new identity may be linked to an existing SelfX customer.
6. SelfX establishes its own customer session.
7. Customer continues to their intended action.
8. Applicable anonymous session history may be associated with the authenticated customer when permitted.

### Failure Flows

- Invalid/expired OTP → retry within configured limits.
- OAuth failure → return to sign-in choices.
- Identity-link conflict → do not silently merge accounts.
- Rate limit exceeded → temporary safe lockout/retry response.

---

## 3.7 Customer Saved Try-On History

### Primary Actor

Registered Customer

### Main Flow

1. Customer opens Try-On history.
2. SelfX returns only that customer's permitted history.
3. History may include:
   - product;
   - merchant/organization;
   - store where applicable;
   - channel;
   - timestamp;
   - status;
   - result image while still within retention.
4. Customer opens a history item.
5. If image retention has expired, SelfX may show non-image history without the deleted original/result image.
6. Customer may continue to the merchant product link where still valid.

### End State

Customer history remains usable without violating the 7-day image-retention policy.

---

## 3.8 Customer - Jewellery Try-On

### Main Flow

1. Customer chooses the **Try On Jewellery** category on the kiosk landing screen.
2. Customer chooses **Browse Jewellery**, then filters and selects an item, or
   **Upload From Mobile**, which opens the QR immediately and then offers
   jewellery selection after the uploaded-photo preview.
3. SelfX resolves the product's configured jewellery type and returns the
   matching person-photo requirements.
4. Browse customers take a live kiosk photo with the selected item's guide.
   They may alternatively use Mobile Upload from capture. Upload-first
   customers reuse their photo after validation against the selected item.
5. The capture/upload UI uses the returned body-region guide and instructions.
6. SelfX validates the person image against the selected jewellery requirements.
7. A suitable image opens Preview and can proceed to generation.
8. An unsuitable image opens the correction screen with Retake or Upload
   Another Photo and one clear reason.
9. SelfX submits the trusted product image, product jewellery type and accepted
   person image through the jewellery provider boundary.

### Rules

- Product selection precedes live capture; upload-first photos must be checked
  against the selected item before generation.
- Customers do not select or override jewellery type.
- Provider execution does not begin until person-image preflight succeeds.
- Detailed quality metrics remain internal.

---

## 3.2.2 Staff/Admin Web Session Restoration

### Primary Actor

Authenticated SelfX staff or platform administrator

### Main Flow

1. User signs in through the production web origin.
2. Browser sends `POST /api/v1/auth/login` to the same web origin.
3. Next.js proxies the request to SelfX API using the server-only upstream URL.
4. SelfX API returns the access token response and sets the HttpOnly refresh
   cookie on the browser-facing `/api/v1/auth` path.
5. User clicks internal AppShell navigation such as Stores or Dashboard.
6. The shell uses client-side routing, so the in-memory access token remains
   available and the document is not reloaded.
7. User reloads, opens a direct `/app/stores` URL or opens a new tab.
8. `SessionProvider` mounts, calls `POST /api/v1/auth/refresh` on the same web
   origin, the browser sends the refresh cookie, and the authenticated session
   is restored if the refresh session is valid.
9. If a protected request later receives an expired/invalid access-token
   response while the refresh session is still valid, the web client refreshes
   once, retries the original request with the new access token and continues
   without showing token-internal error text.

### Notes

The refresh token is never exposed to JavaScript or stored in localStorage or
sessionStorage. The same-origin web proxy does not replace SelfX API tenant
authorization and is not a general API Gateway.

---

# 4. Organization and Store Journeys

## 4.0 Production Platform Initialization

### Primary Actor

SelfX production operator

### Main Flow

1. Operator deploys the SelfX API and web frontend against the production
   PostgreSQL database.
2. Operator confirms production health and readiness are online.
3. Operator sets the temporary production bootstrap gates and first-admin
   email/password/display-name variables in the production API environment.
4. Operator manually runs the one-time production platform admin bootstrap
   command against the deployed API environment.
5. SelfX verifies the production user database is empty, locks the bootstrap
   transaction, creates the first user and assigns active `SELFX_SUPER_ADMIN`
   atomically.
6. Operator removes the temporary bootstrap gates and credential variables from
   Railway and applies the variable removal as needed.
7. The initialized platform administrator signs in through the standard
   production frontend login flow.

### Alternate / Refusal Flows

- If `NODE_ENV` is not production or either explicit safety gate is missing,
  the command refuses without database mutation.
- If users already exist in any incompatible state, the command refuses without
  resetting passwords, promoting users or changing email addresses.
- If the exact first administrator is already active with active
  `SELFX_SUPER_ADMIN`, a retry reports initialization complete and performs no
  mutation.

### Boundary

There is no public bootstrap endpoint, setup route, signup shortcut, direct SQL
procedure or automatic startup seed for creating the first production platform
administrator.

## 4.1 Organization Creation — SelfX Admin

### Primary Actor

SelfX Super Admin

### Main Flow

1. SelfX admin opens organization management.
2. Admin creates a new organization shell or onboarding application.
3. Admin enters required organization information.
4. SelfX records onboarding/application status separately from organization operational status.
5. Organization status begins as `PENDING_ACTIVATION` unless an explicit activation action is completed.
6. Initial commercial, document, contract or entitlement requirements may be reviewed manually.
7. Intended organization owner/admin access may be recorded, but normal tenant operation is not available before activation.
8. Authorized SelfX platform administrator approves or rejects the application.
9. If activation prerequisites are satisfied, authorized SelfX platform administrator activates the organization.
10. Audit events are recorded for creation/submission, review, approval/rejection and activation.

### End State

Organization exists in onboarding/review or becomes `ACTIVE` only after explicit platform activation.

---

## 4.2 Organization Self-Registration

### Primary Actor

Prospective Organization Owner

### Main Flow

1. User begins SelfX organization registration.
2. User verifies account identity.
3. User provides organization information.
4. SelfX creates or updates an onboarding application.
5. A pending organization shell may be created with operational status `PENDING_ACTIVATION`.
6. The submitting user may be recorded as the intended initial `ORGANIZATION_OWNER`.
7. The intended owner membership remains pending activation and cannot perform normal tenant operations.
8. Application status moves through `SUBMITTED`, `UNDER_REVIEW`, `NEEDS_INFORMATION`, `APPROVED` or `REJECTED`.
9. SelfX reviews required information, documents and commercial prerequisites according to the applicable onboarding model.
10. Authorized SelfX platform administrator approves or rejects the application.
11. If the application is approved but activation prerequisites remain, the organization stays `PENDING_ACTIVATION`.
12. When all required activation conditions are satisfied, authorized SelfX platform administrator activates the organization.
13. The approved initial owner membership becomes active and usable for normal tenant authorization.
14. User may proceed to organization setup only after activation.

### Notes

Self-service onboarding may be gated during early rollout without changing the underlying architecture.

Registration is not activation. A submitted or approved application must not expose normal store management, membership administration, product management, kiosk operation, paid Try-On execution or normal tenant business APIs before organization activation.

---

## 4.2.1 Organization Applicant Status

### Primary Actor

Prospective Organization Owner

### Preconditions

- User has submitted or drafted an organization application.

### Main Flow

1. User opens the organization onboarding/status area.
2. SelfX shows the current application status:
   - DRAFT;
   - SUBMITTED;
   - UNDER_REVIEW;
   - NEEDS_INFORMATION;
   - APPROVED;
   - REJECTED.
3. SelfX separately shows the organization operational status where a pending organization shell exists:
   - PENDING_ACTIVATION;
   - ACTIVE;
   - SUSPENDED;
   - ARCHIVED.
4. If more information or documents are required, user sees the requested items and permitted next action.
5. If application is approved but activation is pending, user sees that activation prerequisites remain.
6. If organization becomes active, user can enter the normal organization setup/dashboard according to their membership permissions.
7. If application is rejected, user sees the approved rejection/status messaging and any permitted follow-up path.

### Rule

The applicant status experience is explicitly approved onboarding/status functionality and is not the normal operational organization dashboard.

---

## 4.3 Create and Configure Store

### Primary Actor

Organization Owner/Admin

### Preconditions

- User has store-management permission.
- Organization operational status is `ACTIVE`.
- User has an active membership in the active organization.

### Main Flow

1. User opens store management.
2. User creates a store/branch.
3. User enters store details.
4. SelfX creates the store under the current organization.
5. User configures relevant store settings.
6. User assigns staff where needed.
7. Products may be enabled/assigned for the store.
8. Kiosks may later be paired to the store.
9. Audit event is recorded.

### Security Rule

Store must always belong to the active authorized organization.

---

## 4.4 Independent Retailer Onboarding

### Primary Actor

Independent Retailer

### Rule

An independent retailer uses the normal structure:

Organization → One Store

### Flow

The onboarding journey is the same as organization + store onboarding.

A separate special backend architecture must not be created for independent stores.

---

## 4.5 Staff Invitation and Access Assignment

### Primary Actor

Authorized Organization/Store Administrator

### Main Flow

1. Admin opens staff management.
2. Admin chooses **Invite Staff**.
3. Admin enters staff identity details.
4. Admin selects a predefined role.
5. Admin selects organization/store scope.
6. SelfX validates that the inviter is allowed to grant that scope.
7. Invitation is created.
8. Staff member accepts invitation and authenticates.
9. Membership becomes active.
10. Audit event is recorded.

### Alternate Flows

- User already has a SelfX account → membership is added to the existing user.
- User already belongs to another organization → existing identity is reused; memberships remain separate.
- Inviter attempts to grant a higher scope than allowed → request denied.

---

## 4.6 Modify / Suspend Staff

### Primary Actor

Authorized Organization/Store Administrator

### Main Flow

1. Admin selects a staff membership.
2. Admin changes role/store scope or suspends access.
3. SelfX validates authorization.
4. Membership is updated.
5. Active permissions immediately reflect the change.
6. Sessions may be revoked where required.
7. Audit event is recorded.

### Security Rule

Removing access must not depend on waiting for a long-lived client token to expire.

---

## 4.7 Organization Switching for Multi-Organization User

### Primary Actor

Staff/Admin User

### Preconditions

- User belongs to more than one organization.

### Main Flow

1. User signs in once.
2. SelfX shows permitted organizations.
3. User selects an organization.
4. Frontend updates active organization context.
5. Each backend request independently validates membership.
6. User works within that organization's allowed store scope.
7. User may switch to another permitted organization later.

### Security Rule

Changing an organization ID manually must not grant access.

---

# 5. Product and Catalog Journeys

## 5.1 Native SelfX Product Creation

### Primary Actor

Authorized Organization User

### Main Flow

1. User opens product management.
2. User creates a product/garment.
3. User enters required product information.
4. User uploads/selects garment image.
5. Product is assigned organization-wide or to selected stores.
6. VTO eligibility/configuration is defined.
7. Product becomes available to approved channels.

### Boundary

SelfX stores only the product/catalog information required for Try-On and approved integrations.

It is not a full inventory/POS workflow.

---

## 5.2 Imported Product Configuration

### Primary Actor

Authorized Merchant User

### Preconditions

- Shopify/WooCommerce integration is connected.
- Product has been synchronized.

### Main Flow

1. User opens synchronized products.
2. User selects a product.
3. SelfX shows imported commerce information.
4. User enables/disables VTO.
5. User selects/configures the garment image where required.
6. User configures store availability or VTO-specific settings.
7. SelfX stores VTO-specific configuration without replacing the external commerce source of truth.

---

# 6. Kiosk Management Journeys

## 6.0 Internal Operator — KIOSK-1 Camera Foundation

### Primary Actor

SelfX developer or authorized kiosk operator validating kiosk hardware.

### Preconditions

- The Flutter kiosk app is running on Windows desktop.
- KIOSK-1 is being used for local camera development only.
- A physical camera may or may not be connected.

### Main Flow

1. Operator opens the SelfX kiosk development home.
2. Operator starts camera test or opens camera settings.
3. Kiosk enumerates available Windows camera devices.
4. Integrated and external USB/UVC cameras are shown through the same device
   selection model.
5. If a locally preferred camera exists and is still available, kiosk attempts
   to initialize it.
6. If the preferred camera is missing, kiosk rediscovers cameras and lets the
   operator select another device.
7. Operator views a large live preview with static framing guidance.
8. Operator captures one still image.
9. The original capture remains local and temporary.
10. OpenCV analyzes a derived/downscaled copy for image quality.
11. Kiosk shows the captured image, quality summary, **Retake** and
    **Use Photo**.
12. **Retake** deletes/replaces the local capture where practical.
13. **Use Photo** accepts the capture into the local development session only.

### Alternate / Failure Flows

- No camera detected -> show no-camera state and refresh action.
- Camera permission/access denied -> show recoverable camera error.
- USB camera is unplugged or preview/capture fails -> dispose safely,
  rediscover devices and allow retry/selection.
- OpenCV analysis fails after the image is technically readable -> show an
  advisory analysis-unavailable warning rather than invalidating the capture.
- Technical invalidity, corrupt capture or unreadable file -> block **Use
  Photo** until retake.

### Boundary

KIOSK-1 does not collect production customer consent, upload images, create
Try-Ons, call SelfX Try-On APIs, call FASHN, perform live OpenCV, run
pose/body-landmark detection, show product selection, perform QR handoff or
store server-side camera configuration.

## 6.0.1 Internal Operator — KIOSK-1.5 Android Primary Validation

### Primary Actor

SelfX developer or authorized kiosk operator validating Android kiosk hardware.

### Preconditions

- The Flutter kiosk app is built as an Android APK.
- Android is the primary kiosk deployment target.
- Windows remains supported for desktop and Windows kiosk testing.
- SelfX commercial rental kiosks currently use primarily 32-inch and 42-inch
  vertically mounted displays.
- A physical Android box may or may not be attached during development.

### Main Flow

1. Operator installs the SelfX kiosk APK on an Android box.
2. Operator launches the same `kiosk` Flutter application.
3. The app presents portrait-first kiosk screens with immersive presentation.
4. Operator grants camera permission when Android requests it.
5. Kiosk enumerates cameras exposed through Android CameraX.
6. Integrated and externally exposed cameras are shown through the same
   `CameraDevice` selection model.
7. Operator selects or restores a locally preferred camera.
8. Operator verifies preview, still capture, quality review, **Retake** and
   local-only **Use Photo**.
9. Operator plugs in a USB webcam where hardware supports it and refreshes
   detected cameras.

### Alternate / Failure Flows

- Android camera permission denied -> show a recoverable permission/camera
  error.
- Camera permission permanently denied -> instruct the operator to enable it in
  Android settings.
- USB webcam does not appear through CameraX -> record the hardware limitation;
  do not add a UVC stack until certified hardware testing proves it is needed.
- No Android hardware is attached during development -> automated tests and APK
  builds can still pass, with hardware verification pending.

### Boundary

KIOSK-1.5 does not implement production kiosk pairing, fleet management, live
OpenCV, pose/body landmarks, subject-aware exposure, SelfX Try-On API upload,
FASHN/provider calls, catalog/product flow or QR handoff.

## 6.0.2 Customer/Operator — KIOSK-1.6 Assisted Capture Validation

### Primary Actor

Customer or authorized kiosk operator validating customer capture UX.

### Preconditions

- The same Flutter kiosk app is running on Android or Windows.
- A camera is available and initialized.
- KIOSK-1.6 is still a local capture foundation; no SelfX Try-On upload or
  provider execution is connected.

### Main Flow

1. Customer/operator opens the customer camera screen.
2. The screen shows **Take Photo** and does not show instant **Capture Now**.
3. Customer/operator presses **Take Photo**.
4. Kiosk reads the local countdown duration preference, defaulting to 5
   seconds when unset.
5. Kiosk shows the live preview with only camera/framing overlays.
6. Kiosk shows countdown/customer guidance in a separate guidance panel below
   the preview on portrait kiosk displays.
7. Kiosk shows scripted guidance such as stepping into position, moving to a
   comfortable distance, centering and holding still.
8. If sounds are enabled locally, kiosk plays countdown cues and selected local
   sound-profile cues. If sound fails or is disabled, capture continues
   silently.
9. Customer/operator may press **Cancel** during countdown.
10. If cancelled, kiosk stops the timer, prevents delayed capture and returns to
   preview.
11. If countdown completes, kiosk captures exactly one still photo.
12. After still capture succeeds, kiosk may play shutter/capture-success audio.
    If capture fails, no success cue is played.
13. Kiosk shows **Checking your photo** while existing OpenCV still-image
    analysis runs.
14. Kiosk opens Review with captured image, quality summary, **Retake** and
    **Use Photo**.
15. **Retake** clears/replaces the local temporary capture and returns to
    preview.
16. **Use Photo** accepts non-blocked captures and opens Photo Ready.
17. Photo Ready shows **Retake** and **Continue**.
18. **Continue** shows the temporary local-session placeholder until product
    selection and Try-On submission are approved in a later phase.

### Alternate / Failure Flows

- Countdown preference is missing or unsupported -> kiosk uses 5 seconds.
- Technical invalidity/corrupt capture -> **Use Photo** remains blocked until
  retake.
- Quality warnings, including analysis unavailable, remain advisory -> customer
  may retake or use the photo.
- Camera capture fails -> kiosk enters a recoverable error state and allows
  retry/preview recovery; capture-success audio is not played.

### Boundary

KIOSK-1.6 scripted guidance is not live readiness detection. It does not detect
person position, multiple people, body coverage, pose, lighting, distance or
subject exposure. Those capabilities belong to KIOSK-2 live subject-aware
analysis.

## 6.0.3 Customer/Operator — KIOSK-2A Live Capture Readiness

### Primary Actor

Customer, assisted by an authorized kiosk operator when needed.

### Preconditions

- The same Flutter kiosk app is running on Android or Windows.
- Android is the primary live-readiness platform.
- Windows remains supported; if live frames are unavailable, the app falls back
  to scripted assisted capture.
- KIOSK-2A does not upload frames, submit Try-On requests or call FASHN/provider
  services.

### Main Flow

1. Customer opens the kiosk capture flow.
2. Customer selects CaptureScope: **TOP**, **BOTTOM** or **FULL BODY**.
3. Kiosk opens the camera screen with the matching subtle framing guide inside
   the preview.
4. Customer presses **Take Photo**.
5. On Android with live frame support, kiosk samples local frames at an adaptive
   target of about 3 FPS and evaluates readiness on-device.
6. Customer guidance stays below the preview in `CaptureGuidancePanel`.
7. Kiosk guides the customer with friendly messages such as **Move back
   slightly**, **Center yourself**, **More light is needed**, **Hold still**,
   **Almost ready** or **Ready**.
8. Kiosk selects one local PrimarySubject: the prominent/target customer who is
   the intended model for this capture session. This uses visual prominence,
   not true physical distance or identity recognition.
9. With the current ML Kit pose path, the kiosk receives only one
   tracked/prominent pose. It must not claim reliable active multi-person
   detection, background-bystander classification or competing-person blocking.
10. The selected PrimarySubject is locked ephemerally across analyzed frames so
    small movement, confidence jitter or brief background motion does not
    immediately switch the intended model.
11. READY must remain stable across several analyzed samples.
12. Once readiness is stable, kiosk starts the final 3/2/1 countdown without
    switching to a different subject mid-countdown.
13. If the locked subject becomes substantially invalid or absent during final
    countdown, kiosk may return to guidance after stable invalid evidence.
14. Countdown completion captures one full-resolution still photo.
15. Kiosk preserves the original still and local normalized TargetSubjectRegion
    semantics without destructive cropping or upload.
16. Existing post-capture OpenCV analysis runs and Review opens.

### Alternate / Failure Flows

- Live frame streaming unsupported -> use KIOSK-1.6 scripted assisted capture.
- Pose/live quality analyzer failure -> degrade guidance, do not invalidate the
  camera.
- Readiness timeout -> show **Try Again** and **Capture Anyway**.
- **Capture Anyway** bypasses readiness/quality warnings only; technical camera,
  capture, corrupt image and decode failures remain blocking.
- Android box + USB webcam behavior remains hardware verification pending until
  SelfX tests the certified hardware.
- Portrait Android display + external camera rotated sideways -> authorized
  operator opens local Camera Settings, uses Camera Orientation Auto first, then
  selects 90 or 270 degrees if needed. The preview updates immediately, the
  captured garment/model photo remains upright in review and the same
  calibration persists after app restart. The Camera Orientation control remains
  available even when the USB/external camera reports no reliable sensor
  orientation metadata.

### Boundary

CaptureScope is customer-facing framing intent, not final garment taxonomy.
FULL BODY may later resolve to ONE_PIECE, FULL_OUTFIT or another canonical
garment semantic. BOTTOM emphasizes lower-body readiness but keeps enough
full-person/face framing for current ML Kit pose continuity. Pose/landmark and
PrimarySubject lock data are local, ephemeral and must not be persisted as
biometric identity or raw pose history.

Future KIOSK-3 must target garment generation at the selected PrimarySubject
only. SelfX must not rely solely on the provider guessing which visible person
should be dressed; unrelated/background people should remain unchanged through
future target extraction and compositing.

## 6.0.4 Customer/Operator — KIOSK-2C Customer Home and Operator Access

### Primary Actors

- Customer
- Authorized kiosk operator

### Preconditions

- The same Flutter kiosk app is running on Android or Windows.
- KIOSK-2C is still local/offline for kiosk presentation and settings access.
- No backend fleet sync, device pairing or Try-On upload is implemented in this
  slice.

### Customer Flow

1. Kiosk launches to the customer-facing idle home.
2. The home shows the bundled SelfX default wallpaper, local/offline
   presentation content and **Start Try-On**.
3. Customer taps **Start Try-On**.
4. Kiosk opens CaptureScope selection.
5. Customer selects **TOP**, **BOTTOM** or **FULL BODY**.
6. Kiosk continues into the existing KIOSK-2A capture/readiness/review/photo
   ready flow.

### Operator Flow

1. Operator double-taps the hidden top-left hotspot on the home.
2. Kiosk reveals an operator icon for a short configured duration.
3. Operator taps the icon.
4. Kiosk prompts for a 6-digit operator PIN.
5. If the PIN is accepted, kiosk opens local Camera Settings.
6. When the operator leaves settings, access is re-locked.

### Alternate / Failure Flows

- Incorrect PIN -> show a generic rejection message without logging the PIN.
- Five failed PIN attempts -> lock operator access for 60 seconds.
- Operator access locked -> customer **Start Try-On** remains usable.
- Reveal timer expires -> operator icon hides and the customer home remains
  unchanged.
- Narrow or portrait settings viewport -> settings content scrolls instead of
  overflowing.

### Boundary

KIOSK-2C does not create persistent operator sessions, backend operator auth,
fleet/device management, CMS synchronization, Product Catalog, Try-On upload or
provider execution. Organization/kiosk wallpaper changes from the SaaS dashboard
remain future work.

## 6.0.4A Customer/Operator — KIOSK-3A Real Kiosk Try-On Generation

### Primary Actors

- Customer
- Authorized kiosk operator or SelfX developer configuring the temporary bridge

### Preconditions

- Flutter kiosk app is running on Android or Windows.
- SelfX API is reachable.
- Backend Try-On Lab generation is enabled and authenticated for development
  validation.
- Kiosk runtime defines `SELFX_KIOSK_API_BASE_URL` and an explicit development
  access token. No provider key is present in Flutter.
- Customer can choose a supported local garment image through the temporary
  picker/preview flow for this milestone.

### Customer Flow

1. Kiosk launches to the customer home.
2. Customer taps **Start Try-On**.
3. Customer chooses a supported garment image and previews it.
4. Kiosk keeps garment semantics internal and resolves the existing
   CaptureScope behavior without showing garment type or photo-style controls.
5. Customer chooses **Take Photo**.
6. Kiosk runs the existing assisted/live capture flow.
7. Customer reviews the accepted full-resolution capture.
8. Customer taps **Use Photo**.
9. Kiosk prepares the person input from the original capture, using
   TargetSubjectRegion when available or full-frame fallback when not.
10. Kiosk submits the run to SelfX and shows generation progress.
11. Kiosk polls the existing run until success, failure or timeout.
12. On success, kiosk opens the result screen with the generated image.
13. Customer may try another garment, retake the photo or finish.

### Alternate / Failure Flows

- Missing API configuration -> show a safe kiosk-not-configured message.
- Missing/invalid garment image -> ask for another garment image before
  capture/generation.
- Network slow or unstable during polling -> continue retrying the existing run
  within the bounded timeout.
- Generation timeout -> offer retry polling, retake photo or choose another
  garment without creating duplicate paid submissions for the existing run.
- Generation failure -> show customer-safe failure text without provider IDs,
  raw HTTP details or stack traces.
- Finish -> clear capture, garment, prepared input, run and result state.

### Boundary

KIOSK-3A uses the existing SelfX backend Try-On path as a development bridge.
It does not implement managed kiosk device auth, fleet sync, Product Catalog,
physical garment capture, QR handoff, target compositing, billing, API Gateway,
new database persistence or provider calls from Flutter.

## 6.0.4B Kiosk/Superadmin — KIOSK-4A Device Provisioning

### Primary Actors

- Physical SelfX kiosk
- SelfX Superadmin

### Preconditions

- Kiosk app is installed and can reach SelfX API.
- Kiosk has no active device refresh credential, or the existing credential has
  been revoked/cleared.
- Superadmin is authenticated in SelfX SaaS.

### Main Flow

1. Kiosk launches and checks secure storage for device credentials.
2. If no valid credential exists, kiosk opens **Pair this kiosk**.
3. Kiosk requests a backend pairing session.
4. Kiosk displays six numeric digits, an `MM:SS` countdown and timer progress.
5. Superadmin opens **Kiosks** in SelfX SaaS.
6. Superadmin chooses **Pair New Kiosk**.
7. Superadmin enters the displayed code, names the kiosk and selects
   `PLATFORM`, `ORGANIZATION` or `STORE` assignment.
8. Backend atomically consumes the code, creates the kiosk device and stores the
   assignment.
9. Kiosk polling detects `PAIRED`, exchanges the one-time provisioning grant and
   stores the device refresh credential in secure storage.
10. Kiosk calls `session/me` and enters customer home.
11. On restart, kiosk refreshes/restores device identity without re-pairing.
12. Superadmin may later deactivate or reactivate the kiosk from the fleet page.
13. Superadmin may delete the kiosk from the normal fleet list when it should no
    longer be managed as an active fleet record.

### Alternate / Failure Flows

- Pairing timer reaches zero -> kiosk requests a new pairing session/code.
- Invalid/expired code -> Superadmin sees "Pairing code expired or invalid."
- Missing provisioning secret during kiosk poll -> request is rejected without
  leaking session details.
- Cross-organization store assignment -> pairing is rejected.
- Temporary network failure during startup -> kiosk shows recoverable retry and
  does not immediately erase a valid identity.
- Expired device access token -> kiosk refreshes its device session, persists
  the rotated refresh credential, retries the original heartbeat/session/config
  request once and remains paired.
- Temporary network, rate limit or server failure during heartbeat or
  configuration sync -> kiosk keeps the secure refresh credential and stays in a
  recoverable waiting/cached state rather than showing a fresh pairing code.
- Inactive device -> device-authenticated operation is blocked until
  reactivated.
- Revoked device -> refresh/session/me/heartbeat fails, kiosk clears device
  credential state and returns to pairing.
- Deleted device -> device-authenticated operation is blocked and the kiosk is
  removed from the normal fleet list while audit history remains.

### Boundary

KIOSK-4A establishes device identity and fleet lifecycle. KIOSK-4B connects
that device identity to production Try-On generation.

## 6.0.4B.1 Customer/Kiosk — KIOSK-4B Production Device Try-On

### Primary Actors

- Kiosk customer
- Active paired SelfX kiosk
- SelfX API

### Preconditions

- Kiosk has an active paired device session.
- SelfX API is reachable.
- Backend provider configuration such as `FASHN_API_KEY` is present
  server-side.
- `TRYON_LAB_ENABLED` may be false; the production kiosk endpoint does not use
  the internal Lab flag.

### Main Flow

1. Kiosk restores or refreshes its device session and opens customer home.
2. Customer taps **Start Try-On**.
3. Customer selects and previews a garment input.
4. Customer chooses **Take Photo** or **Use Your Phone**.
5. Kiosk obtains the accepted person photo and prepared target input.
6. Kiosk submits multipart `personImage`, `garmentImage` and one
   `clientRequestId` to `POST /api/v1/kiosk/try-on/runs` with its device access
   token.
7. Backend validates `typ: "kiosk_device_access"`, reloads the current device
   record, requires `ACTIVE`, derives assignment context and creates or returns
   the idempotent device-owned run.
8. The shared provider-neutral Try-On execution service submits to the server
   FASHN adapter.
9. Kiosk polls `GET /api/v1/kiosk/try-on/runs/:runId` using the same device
   session and refresh flow.
10. On success, kiosk opens the result screen with the generated image.
11. Customer may try another garment, retake the photo or finish.
12. Finish clears customer capture, prepared input, garment, run and result
    state but keeps the paired device identity.

### Alternate / Failure Flows

- Missing API base URL -> kiosk shows a safe configuration message.
- Expired access token -> kiosk refreshes through the existing device session
  flow and retries the current status/create request safely.
- Same device retries the same `clientRequestId` -> backend returns the same run
  and does not submit a second paid provider generation.
- Device A requests Device B's run -> backend returns not found.
- Inactive/revoked/deleted/unpaired device -> backend rejects the request; kiosk
  stops polling, clears device auth and returns to pairing where appropriate.
- Provider failure -> kiosk shows customer-safe failure text without provider
  IDs, auth details, stack traces or raw HTTP payloads.

### Boundary

KIOSK-4B does not implement Product Catalog, Organizations management, full
RBAC, QR result continuation, checkout, billing, Redis/BullMQ, API Gateway,
target compositing, Shopify, WooCommerce or provider client code in Flutter.

## 6.0.4C Customer/Kiosk — Secure Mobile Photo Upload

### Primary Actors

- Kiosk customer
- Active paired SelfX kiosk
- Customer phone browser

### Preconditions

- Kiosk is paired and online.
- Customer is in either the garment-photo or model/person-photo acquisition step.
- SelfX API object-storage upload configuration is available.

### Main Flow

1. Kiosk opens a purpose-specific phone upload choice for either garment photo
   or model/person photo acquisition.
2. Customer chooses **Use Your Phone**.
3. Kiosk shows a preparing state while it creates a customer upload session
   with its device access token.
4. After session creation succeeds, the kiosk displays a QR code, five-minute
   countdown and waiting status derived from backend `expiresAt/serverTime`.
5. Customer scans the QR code with their phone.
6. Phone opens the public SelfX upload page without staff login.
7. Customer takes a photo or chooses one from the phone.
8. Customer confirms **Upload Photo**.
9. Browser asks SelfX for a signed upload intent and uploads only to the
   server-generated object key.
10. Browser calls SelfX to complete validation.
11. Kiosk polling sees `READY` and shows the uploaded photo preview.
12. Customer chooses **Use This Photo**.
13. Kiosk downloads the ready photo into temporary local storage, marks the
   upload session consumed with the expected purpose and continues to garment
   review or generation as appropriate.

### Alternate / Failure Flows

- Countdown expires -> upload session becomes `EXPIRED`; customer scans a new QR
  if they still want phone upload.
- Session creation fails -> kiosk shows safe **Try Again** and **Cancel**
  actions instead of an indefinite spinner. Safe diagnostics may show only a
  canonical code/status, never tokens or capability values.
- Expired or invalid device access token during customer-upload create/status
  -> kiosk attempts one device-session refresh, retries the upload request once
  if refresh succeeds, and does not loop.
- Unpaired, revoked, deleted or inactive device state during customer upload ->
  kiosk clears invalid device auth and returns to pairing.
- Non-auth upload failures such as normal HTTP 400 validation failures, 409,
  429, 5xx, timeout or connection errors -> kiosk stays in the upload
  retry/cancel flow and does not clear a healthy pairing.
- Customer cancels on kiosk -> upload session becomes `CANCELLED` and any stored
  object is deleted best-effort.
- Customer uploads invalid, corrupt, oversized or unsupported image -> backend
  marks the session `REJECTED`; kiosk stays in upload flow and can create a new
  QR.
- Customer wants another phone photo -> kiosk cancels/replaces the old session
  and creates a fresh capability.
- Network interruption -> kiosk keeps polling with safe waiting text; cancelled
  or expired sessions cannot later become ready.
- Purpose mismatch -> backend rejects consume. A garment upload cannot silently
  become the model/person photo and a model/person upload cannot silently become
  the garment reference.

### Boundary

KIOSK-4C introduced the secure phone-upload source and KIOSK-5A reuses it for
both garment and model/person inputs. This does not implement Product Catalog,
QR result handoff, persistent customer accounts, checkout, billing, API Gateway
or provider calls from Flutter.

## 6.0.4D Customer/Kiosk — KIOSK-5B Fidelity and Compatibility

### Main Flow

1. Customer completes a Try-On and reaches the generated result.
2. Customer chooses **Try Another Garment**.
3. Kiosk retains the accepted model/person photo, its internal ModelCoverage and
   paired device identity.
4. Kiosk clears the previous garment, garment reference metadata, run, result
   and client request ID.
5. Customer chooses **Top**, **Bottom** or **Full Outfit** again.
6. If the retained model photo is compatible with the selected category, the
   kiosk skips model acquisition and continues to garment acquisition/review.
7. If the retained model photo is not compatible, the kiosk asks for an updated
   photo before generation.
8. When the model/photo source is phone upload, the kiosk downloads the
   backend-validated image, resolves internal ModelCoverage from the still image
   and accepts the photo only after that analysis completes.
9. Replacing a phone-uploaded model photo clears the previous internal coverage
   before resolving coverage for the new image.

### Customer Guidance

- Bottom incompatibility shows **Update your photo to try bottoms** and "We
  need to see more of your lower body for this item."
- Full Outfit incompatibility shows **Update your photo to try a full outfit**
  and "We need a full-body photo for this item."
- The customer never sees `UPPER_BODY`, `LOWER_BODY`, `FULL_BODY`,
  ModelCoverage, provider requirements or a compatibility matrix.
- Phone-upload UNKNOWN/unavailable analysis uses the same update-photo guidance
  and must not claim technical pose, landmark or body-part detection details.

### Boundary

SelfX internally resolves garment reference semantics. Product/hanger/unknown
garment references use safe AUTO provider photo-type behavior, while verified
person-worn references may map to ON_MODEL internally. KIOSK-5B does not add
Product Catalog, Try-On Max, another provider, billing, RBAC or Windows live
pose analysis. KIOSK-5B.1 does not add Windows still-image pose analysis,
durable ModelCoverage persistence or garment-upload model coverage analysis.

## 6.0.5 Operator — Premium Settings Navigation

### Primary Actor

Authorized kiosk operator.

### Main Flow

1. Operator unlocks settings through the hidden hotspot and six-digit PIN.
2. Kiosk opens **Operator Settings**.
3. On wide layouts, operator uses the settings navigation rail to choose
   Camera, Capture, Display, Audio, Diagnostics or System.
4. On narrow/portrait layouts, operator uses the adapted category tabs and
   scrolls as needed.
5. Camera shows human-readable camera name, connection state and resolution.
6. Technical hardware IDs are available only under Diagnostics/hardware details.
7. Camera preview remains bounded so settings and preview are both visible.

### Boundary

This journey does not include SaaS dashboard wallpaper management, fleet sync,
device provisioning, RBAC changes or backend configuration APIs.

## 7.0 Design System Consumer Journey

Future SaaS module builders use the shared SelfX design system for primary,
secondary, selected, ghost and danger actions. The primary action color is
`#FF7119` with white text; secondary/inactive controls use white/light surfaces,
dark text and neutral borders; destructive actions remain red. SaaS web uses
premium clean Shadcn-first patterns, while Windows, mobile and kiosk use solid
premium cards/buttons rather than glassmorphism. Flutter applications match the
same SelfX design semantics through Flutter-native components rather than
React/shadcn components.

Customer-mode kiosk journeys should look commercial. Implementation labels such
as wallpaper mode, default wallpaper source or platform readiness belong in
operator Display/Diagnostics views, not the normal customer home. CaptureScope
selection uses the standardized selected/inactive solid-button treatment and
preserves TOP, BOTTOM and FULL BODY semantics.

## 6.1 New Kiosk Pairing

### Primary Actors

- Store/Organization Admin
- Kiosk device

### Preconditions

- Kiosk app installed.
- Device can reach SelfX.
- Admin has kiosk-management permission.

### Main Flow

1. Kiosk starts in UNPAIRED state.
2. Kiosk requests a temporary pairing code/QR.
3. Admin opens SelfX kiosk management.
4. Admin selects **Pair Kiosk**.
5. Admin enters/scans the pairing code.
6. Admin selects organization/store context.
7. Admin assigns a kiosk name/metadata.
8. Backend validates the pairing request.
9. Backend creates/activates the device identity.
10. Kiosk securely receives its device credentials/session.
11. Kiosk fetches configuration.
12. Kiosk begins heartbeat.
13. Audit event is recorded.

### End State

Kiosk is securely associated with one organization and store.

---

## 6.2 Kiosk Heartbeat and Health

### Primary Actor

Kiosk Device

### Main Flow

1. Kiosk periodically sends a heartbeat.
2. SelfX validates device identity.
3. Safe operational metadata is recorded.
4. Dashboard updates online/offline/health status.
5. Missing heartbeats eventually mark the device offline/degraded.

### Data Must Not Include

- customer images;
- provider secrets;
- authentication secrets.

---

## 6.3 Kiosk Unpair / Disable

### Primary Actor

Authorized Admin

### Main Flow

1. Admin selects a kiosk.
2. Admin chooses disable or unpair.
3. SelfX validates permission.
4. Device authorization is revoked.
5. Kiosk detects revocation during authenticated communication.
6. Kiosk clears protected pairing/session state.
7. Kiosk returns to appropriate disabled/unpaired state.
8. Audit event is recorded.

---

## 6.4 Kiosk Remote Configuration

### Primary Actor

SelfX Superadmin

### Main Flow

1. Superadmin opens **Kiosks** in the SaaS application.
2. Superadmin selects an individual paired kiosk and opens **Configuration**.
3. Superadmin updates customer-home presentation, capture settings, enabled
   garment intent categories or session idle timeout.
4. SelfX validates the configuration and saves a new per-device configuration
   version.
5. The physical kiosk sees `latestConfigurationVersion` during
   `session/me`/heartbeat discovery.
6. If the version is newer than the active local configuration, the kiosk calls
   `/api/v1/kiosk/configuration` with its device access token.
7. The kiosk validates/downloads presentation assets and activates the new
   configuration only after local preparation succeeds.
8. The kiosk caches the safe configuration locally and continues customer
   operation.

### Alternate / Failure Flows

- If the kiosk is offline, it continues with the last valid cached
  configuration.
- If no cached configuration exists, the kiosk uses bundled SelfX defaults.
- If a presentation asset fails validation/download, the kiosk keeps the last
  valid active configuration.
- Remote camera preference remains out of scope until a stable certified device
  identifier exists.

---

# 7. Shopify Journeys

## 7.1 Shopify Merchant Installation

### Primary Actor

Shopify Merchant

### Main Flow

1. Merchant installs the SelfX Shopify app.
2. Shopify authorization flow runs.
3. The Shopify app verifies the shop and creates a short-lived SelfX link
   session through a server-to-server request.
4. Merchant signs in to SelfX and selects an active Store they are allowed to
   manage.
5. Merchant approves linking that Shopify shop to the selected Store.
6. The Shopify app redeems the approval once and stores the returned
   Store-scoped SelfX credential on its server.
7. The Shopify integration record is activated.
8. Required product data begins initial synchronization.
9. Merchant configures VTO-eligible products.
10. Merchant enables the SelfX storefront extension/block.
11. SelfX Try-On becomes available on configured products.

### Security Rules

- Shopify credentials remain server-side.
- Merchant secrets are never exposed in storefront code.
- Link sessions expire after ten minutes and can be redeemed only once.
- Linking requires `integrations.manage` for the selected active SelfX Store.
- A Shopify shop cannot be linked to more than one SelfX Store.

---

## 7.2 Shopify Product Synchronization

### Primary Actors

- Shopify
- SelfX integration worker

### Main Flow

1. Initial catalog data is imported.
2. SelfX creates/updates external product mappings.
3. Shopify sends product webhooks for changes.
4. SelfX verifies webhook authenticity.
5. Sync job is queued.
6. SelfX updates normalized product data.
7. Periodic reconciliation detects missed events/drift.

### Rule

Shopify remains authoritative for commerce data.

---

## 7.3 Shopify Customer Try-On

### Primary Actor

Customer on Merchant Shopify Store

### Main Flow

1. Customer opens an eligible Shopify product page.
2. Normal Shopify product details and purchase controls remain available.
3. Customer selects **Try It On**.
4. SelfX Try-On experience opens.
5. Customer uploads/captures or reuses an allowed person image.
6. SelfX creates and generates the Try-On.
7. Customer views the result.
8. Customer closes/continues from the Try-On experience.
9. If purchasing, customer uses Shopify's normal cart/checkout flow.

### Boundary

SelfX does not replace Shopify checkout.

---

# 8. WooCommerce Journeys

## 8.1 WooCommerce Merchant Connection

### Primary Actor

WooCommerce Merchant

### Main Flow

1. Merchant installs the SelfX WooCommerce plugin.
2. In WooCommerce settings, merchant starts a short-lived SelfX connection request.
3. Merchant signs in or creates a SelfX account and selects an active Store they may manage. A newly created eligible Store receives its one-time Starter trial.
4. Merchant approves the website in SelfX and returns to WooCommerce. The plugin receives its Store-bound credential server-to-server; reconnecting does not grant another trial.
5. Product synchronization begins. The plugin and Shopify app display the linked Store's current plan and shared credit balance or pay-as-you-go usage.
6. Active imported products with an image default to Try-On enabled; the merchant may disable products in SelfX. Clearly non-clothing categories show a check-the-category message if Try-On is requested.

---

## 8.2 WooCommerce Product Synchronization

### Main Flow

1. Initial product catalog is synchronized.
2. SelfX stores normalized product mappings.
3. WooCommerce product webhooks trigger incremental sync.
4. SelfX validates webhook signature.
5. Integration worker updates affected products.
6. Periodic reconciliation repairs missed updates.

### Rule

WooCommerce remains authoritative for commerce data.

---

## 8.3 WooCommerce Customer Try-On

### Main Flow

1. Customer opens an eligible WooCommerce product.
2. Customer selects **Try It On**.
3. SelfX performs the Try-On workflow.
4. Customer views the result.
5. Customer continues through normal WooCommerce cart/checkout if purchasing.

---

# 9. Public API Journeys

## 9.1 Organization Creates Public API Key

### Primary Actor

Authorized Organization Admin

### Preconditions

- Public API entitlement is enabled.

### Main Flow

1. Admin opens developer/API settings.
2. Admin creates an API key.
3. Admin chooses name/environment/scopes.
4. SelfX creates a secret.
5. Secret is shown once.
6. SelfX stores only protected/hashed key material as designed.
7. Admin stores the secret securely.
8. Audit event is recorded.

### Alternate Flow

- Organization lacks entitlement → creation denied with appropriate upgrade/contact flow.

---

## 9.2 Public API Try-On

### Primary Actor

External Organization Application

### Main Flow

1. Client authenticates with an approved API key.
2. Client requests upload authorization where needed.
3. Person/garment assets are uploaded.
4. Client calls the versioned Try-On endpoint.
5. SelfX verifies:
   - API key;
   - scopes;
   - organization;
   - quota;
   - input.
6. SelfX creates the Try-On.
7. SelfX returns an asynchronous queued response.
8. Worker generates the Try-On.
9. Client either polls the status endpoint or receives an approved webhook.
10. Client retrieves/uses the completed result according to access rules.

### Failure Flows

- Invalid/revoked key → unauthorized.
- Missing scope → forbidden.
- Quota exceeded → quota response.
- Provider busy → request stays queued.
- Provider failure → retry/fallback policy applies.

---

## 9.3 Public API Webhook Delivery

### Primary Actors

- SelfX
- External client endpoint

### Main Flow

1. A subscribed event occurs.
2. SelfX creates a stable event ID.
3. SelfX signs the webhook.
4. Delivery is attempted.
5. Client verifies signature.
6. Client processes the event idempotently.
7. SelfX records delivery result.
8. Failed delivery is retried according to policy.

### Rule

Webhook delivery is treated as at-least-once.

---

# 10. SelfX Platform Administration Journeys

## 10.1 Store Administration View

### Primary Actor

SelfX Admin or Superadmin

### Main Flow

1. Admin opens an authorized Store context.
2. SelfX checks the assigned Platform permission.
3. Admin sees permitted Store operational information.
4. Sensitive secrets/passwords are never exposed.
5. Any sensitive administrative actions are audited.

---

## 10.2 Controlled Impersonation

### Primary Actor

Authorized SelfX Admin

### Preconditions

- User has impersonation permission.

### Main Flow

1. Admin selects organization/store context.
2. Admin requests impersonation.
3. SelfX records the real actor, effective context, and administrator auth session.
4. Each authenticated login session has its own independent Store context; a
   user's other browser/device sessions are unaffected.
5. Repeating the same start request in that login session returns the existing
   impersonation. Starting a different Store context replaces only that
   session's current context.
6. Impersonation remains active until explicitly ended or the administrator
   auth session is revoked or expires.
7. UI visibly indicates impersonation.
8. Admin performs allowed actions under the effective context.
9. Audit events preserve the real platform actor.
10. Admin explicitly exits, logs out, or the auth session expires.
11. Ending impersonation affects only the current authenticated login session.

### Security Rules

Impersonation must never reveal:

- passwords;
- API keys;
- provider credentials;
- integration secrets.

---

## 10.3 Organization Application Review and Activation

### Primary Actor

Authorized SelfX Platform Administrator

### Preconditions

- Platform user has the required platform permission for the action.
- Organization application exists.

### Main Flow

1. Platform administrator opens pending organization applications.
2. SelfX checks platform permission such as `ORGANIZATION_APPLICATION_REVIEW`.
3. Administrator reviews applicant and business information.
4. Administrator reviews document/verification/commercial status where available.
5. Administrator starts review, requests information, approves, or rejects according to explicit platform permissions.
6. If approved but activation prerequisites remain, application may be `APPROVED` while organization remains `PENDING_ACTIVATION`.
7. When requirements are satisfied or manually confirmed, administrator performs the explicit activation action with `ORGANIZATION_ACTIVATE`.
8. SelfX changes organization status to `ACTIVE`.
9. SelfX activates the approved initial owner membership according to the membership activation rules.
10. Audit events preserve the actual SelfX platform actor and action.

### Boundary

Organization approval and activation are platform-domain actions. Merchant organization roles must not approve, reject, activate or suspend organizations.

---

# 11. Subscription and Usage Journeys

## 11.1 Trial Start

### Primary Actor

Organization

### Main Flow

1. Organization becomes eligible for trial.
2. SelfX creates trial subscription state.
3. Trial includes:
   - start time;
   - end time;
   - generation allowance.
4. Organization uses SelfX features according to trial entitlements.
5. Usage events are recorded.
6. Trial remains valid only while both time and usage conditions permit.

---

## 11.2 Try-On Usage Consumption

### Main Flow

1. Try-On request reaches entitlement/quota check.
2. SelfX verifies feature entitlement.
3. SelfX atomically reserves/checks quota.
4. Generation proceeds.
5. Provider attempts are recorded separately from billable usage.
6. On successful customer Try-On completion, SelfX records the approved billable usage event.
7. Usage aggregates update asynchronously if required.

### Rule

Provider retries do not automatically count as extra customer Try-Ons.

---

## 11.3 Payment Failure / Grace / Suspension

### Primary Actor

Organization

### Main Flow

1. Billing provider/manual process reports payment issue.
2. SelfX updates canonical subscription state.
3. Grace period begins if configured.
4. Organization is notified according to policy.
5. During/after grace, billable functionality may be restricted.
6. Business data remains preserved.
7. If payment is restored, access returns according to subscription state.
8. Billing/subscription changes are audited.

---

# 12. Failure and Recovery Journeys

## 12.1 Provider Capacity Exhausted

### Main Flow

1. Try-On is accepted by SelfX.
2. Eligible provider has no available capacity.
3. Try-On remains queued.
4. Customer sees queued/waiting state.
5. When capacity opens:
   - request is dispatched to the provider; or
   - approved provider spillover is used.
6. Try-On continues normally.

### Rule

Provider capacity exhaustion must not silently drop the request.

---

## 12.2 Primary AI Provider Temporarily Fails

### Main Flow

1. Provider attempt fails with a retryable error.
2. SelfX normalizes the error.
3. Retry policy is evaluated.
4. SelfX may:
   - retry the same provider after backoff;
   - route to an approved fallback provider;
   - keep the request queued;
   - fail after bounded retry policy is exhausted.
5. Customer receives provider-neutral status/error behavior.

---

## 12.3 Kiosk Loses Internet Before Try-On Submission

### Main Flow

1. Kiosk detects connectivity failure.
2. Cached product browsing may remain available.
3. Try-On generation is disabled/unavailable.
4. Customer is informed that generation requires connectivity.
5. Sensitive images are not accumulated indefinitely for later background submission.

---

## 12.4 Kiosk Loses Internet After Try-On Submission

### Main Flow

1. Try-On has already been created in SelfX.
2. Kiosk loses connectivity.
3. Kiosk retains only the minimum safe Try-On reference needed for recovery.
4. On reconnect, kiosk queries the existing Try-On.
5. Existing result/state is recovered.
6. No duplicate Try-On should be created.

---

## 12.5 Queue / Worker Interruption

### Main Flow

1. PostgreSQL retains durable Try-On/provider-attempt state.
2. Worker/Redis interruption prevents normal execution.
3. Monitoring detects queue/worker issue.
4. Reconciliation identifies durable records with missing/stalled jobs.
5. Jobs are safely recreated/retried.
6. Idempotency prevents duplicate business effects.

---

## 12.6 Integration Sync Failure

### Main Flow

1. Shopify/WooCommerce sync fails temporarily.
2. Integration health becomes degraded.
3. Last known synchronized product data is retained.
4. Retry/reconciliation is scheduled.
5. Authorized merchant can see integration health/error.
6. Successful reconciliation restores healthy state.

---

# 13. Customer Image Retention Journey

### System Actor

SelfX retention worker

### Main Flow

1. Customer image/result reaches retention expiry.
2. Cleanup worker identifies expired asset.
3. Private object is deleted from object storage.
4. Asset metadata is updated according to the database design.
5. Generated/original image becomes inaccessible.
6. Permitted non-image Try-On history remains.
7. Storage lifecycle rules act as an additional safety net.

### Rule

Product/garment catalog images are excluded from the customer 7-day cleanup rule.

---

# 14. End-to-End Channel Summary

## Kiosk

Customer → Consent → Select/Capture Garment → Capture Person → Queue → AI → Result → QR → Merchant Product Destination

## Mobile

Customer → Product Details → Try It On → AI Result → Saved History → Merchant Purchase Destination

## Shopify

Shopify Product → SelfX Try-On → Result → Shopify Cart/Checkout

## WooCommerce

WooCommerce Product → SelfX Try-On → Result → WooCommerce Cart/Checkout

## Public API

External Client → SelfX API → Queue → Provider → Result → Poll/Webhook

---

# 15. Journey Guardrails

All implementations of these journeys must preserve the following:

- no cross-organization data access;
- no cross-store access outside granted scope;
- no AI provider secrets in clients;
- no direct provider calls from client applications;
- no permanent kiosk customer sessions;
- no customer image retention beyond approved policy;
- no customer checkout/payment on kiosk in the initial product;
- no duplicated core Try-On logic across channels;
- no raw provider status/error dependency in customer-facing clients;
- no unbounded waiting request while AI inference runs;
- no request loss when provider capacity is full;
- no duplicate billing/usage from retries;
- no automatic unsafe account merging;
- no unsafe impersonation.

---

# 16. Status

**User Journeys & System Flows v1.0 — APPROVED BASELINE**

This document defines the major end-to-end journeys required before detailed UI/UX screen specification and database schema design.

### Merchant plan selection and settlement (2026-11-26)

A merchant opens Billing in SelfX or Manage plan from WooCommerce for the same authorized linked Store. Shopify-connected billing routes to the authenticated Shopify Plans page. Other eligible Stores review a plan, currency, price/usage rate and effective date, accept terms and pay through the SelfX-owned PhonePe account where payment is required. Payment remains pending until server verification; the merchant may check or safely cancel an unpaid QR. A repeated request resumes its existing operation. Verified future changes show the current and scheduled plan until renewal. Paying completed usage restores access that was paused for an overdue bill. Linking/reconnecting channels grants no new trial. A pre-existing paid fixed SelfX period must finish before moving billing to Shopify; legacy metered usage remains attributed to its original billing cycle and is not re-billed through Shopify.

### Shopify reinstall and storefront recovery (2026-11-26)
Reinstall -> reconnect the same approved SelfX Store -> explicit owner approval -> catalog import -> verify plan status -> approve paid changes in Shopify. Plans presents connection recovery until approval completes. Shopper product controls stay hidden until availability succeeds and launch checks availability again.


### STORE-CREDITS-2 — Merchant purchase journey (2026-11-26)

Buy credits chooses a pack, displays its one-time total, credit quantity and configured features/limits, and requests provider approval. Approval adds credits once and applies the selected profile without removing unused credits. Merchants may buy the same pack again. Shopify-linked Stores route purchases to Shopify from every management surface; other eligible Stores use SelfX-owned PhonePe. Enable PAYG is a separate consented action, with an explicit Shopify spending cap where applicable. Existing prepaid credits are consumed first; paid successful usage starts only after exhaustion. Disabling PAYG leaves the prepaid balance and last pack profile intact. Uninstall/reconnect does not erase credits or restore the Starter trial. Old monthly credit contracts are verified and retired before new checkout. This supersedes renewal-based fixed-plan selection journeys above.

### Android kiosk Live Try-On pilot (2026-12-19)

Customer selects Live Try-On on an eligible kiosk, accepts the short dedicated
consent, chooses one garment from the existing catalog, confirms the live
camera, and starts processing. The preview switches from local to processed
video. The countdown ends the session automatically; End session can stop it
earlier. During the session, only Back, countdown and End session controls
appear over the processed video. If the stream stops, the customer can retry.
After the session, the local processed video recording can be played, paused
and replayed above catalog categories and products. If recording fails, the
last processed frame appears. If no processed frame was received, the screen
says so. The temporary recording is cleared when leaving or starting over;
there is no video download.
If session creation reports insufficient credits, the customer sees that state
and can return without waiting on a pending session.
