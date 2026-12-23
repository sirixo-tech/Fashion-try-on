## Document Evolution

### CUSTOMER-DISCOVERY — Eligible product cards (2026-12-14)

Apply active Store/category, enabled Try-On and GARMENT constraints, then reuse existing media/import checks before assembling eligible pages using bounded keyset batches. Details, saved-product reads and launch sources share eligibility; merchant and kiosk services stay unchanged. See `CUSTOMER-MOBILE-ELIGIBLE-CARDS.md`.

### CUSTOMER-DISCOVERY-4 — Durable launch fanout (2026-12-13)

Permission-guarded merchant announcement APIs persist a unique Store/kind/resource event. Bounded restart-safe fanout reuses customer inbox and encrypted device deliveries, rechecking eligibility before push. Session-owned lookup resolves taps; legacy clients retain look-only inbox and delivery behavior. See `CUSTOMER-MOBILE-DISCOVERY-4.md`.

### CUSTOMER-DISCOVERY-3 — Customer catalogue actions (2026-12-13)

Authenticated follow read/PUT/DELETE routes and legacy favourite endpoints use
shared customer catalogue actions. Writes validate active customer/Store/product
ownership with transaction locks; discovery projection controls visibility.
Mobile shares confirmed state and rejects stale action results. Existing Try-On
billing remains central. See `CUSTOMER-MOBILE-DISCOVERY-3.md`.

### CUSTOMER-DISCOVERY-2 — Customer discovery reads (2026-12-13)

Authenticated `/customer/discovery` product/list/Store reads project active
same-Store-owned catalog records without broadening kiosk authorization. Bounded
signed cursor pages, safe media/branding and native/imported display prices are
implemented. Mobile uses the shared personal-credit Try-On path. See
`CUSTOMER-MOBILE-DISCOVERY-2.md`; no provider or billing engine is duplicated.

### CUSTOMER-DISCOVERY-1 — Catalog audit and rules (2026-12-13)

The customer-discovery read model will project active Store products across
active merchant tenants without changing Store-bound kiosk catalog
authorization. Existing product metadata, safe media access, saved-garment
identities and shared Try-On services are reused. This stage records gaps/rules
in `CUSTOMER-MOBILE-DISCOVERY-1-CATALOG-RULES.md`; it adds no endpoints or
runtime behavior.

### CUSTOMER-MOBILE — Email-first authentication (2026-12-13)

Customer phone authentication is disabled in backend configuration independently
of Firebase readiness. Reject phone preflight, Firebase-token login, phone
linking and password aliases; expose phone=false in capabilities. Retain
implementation and data. Existing email verification/recovery, session checks
and secure Google linking remain. See `CUSTOMER-MOBILE-EMAIL-AUTH.md`.

### ONLINE-STORE-12 — VASTRAA Theme 5 (2026-12-11)

Add the fifth private storefront theme using the Juice reference in
`design-references/juice-fY2-FA0Ci9N98KPeioWN4yvSnUjOrQ496Grw-UVRAMk/design.html`.
The saved theme ID is `vastraa`; its optional palette and three hero image slots
extend the existing Store-scoped Homepage JSON and authenticated draft API.
No migration is needed. Store catalog, collections, menus, pages and footer
remain shared. Theme photography and licensed fonts are local assets; uploaded
hero images use existing HTTPS and same-Store asset validation/signing.

### ONLINE-STORE-9 — Contact Us (2026-12-08)

Extend versioned StorefrontContent JSON with an optional bounded Contact page.
Older clients preserve it; reads supply a hidden default. Strict DTO validation
checks the page URL name, E.164-style WhatsApp number and HTTPS directions URL.
Existing Store details remain the source for email, phone and address. The
authenticated storefront resolves `page=contact-us` by the saved URL name, and
menu target `contact` follows visibility. Shared page metadata and each theme's
tokens style the page. Direct WhatsApp uses wa.me; no API messaging or new table.

### ONLINE-STORE-8 — About Us (2026-12-08)

Extend the same versioned StorefrontContent API with an optional bounded About
page. Older clients that omit it preserve existing data. Reads supply hidden
defaults and sign the banner/section image keys. Save validates strict nested
DTOs, same-Store uploaded assets and visible collection CTA destinations. Menu
type `page`, target `about`, resolves the Store's current page URL name and is
omitted when hidden. All five theme shells render the same page content. SEO
title/description and sharing banner update document metadata; existing private
Store authentication/noindex remains. No publishing or new service is added.

### ONLINE-STORE-7 — Shared collections, menus and footer (2026-12-08)

`/api/v1/admin/stores/:storeId/storefront/content` reads/writes one bounded,
versioned Store configuration. Existing session, impersonation and resource RBAC
require `stores.view` for reads and `stores.update` for writes. Validate same-Store
active native products, uploaded assets, HTTPS external/social/image URLs, unique
collection slugs, valid assignments and two-level menu parents. Audit the actual
actor and reject stale versions. Collection images reuse the existing upload
intent and signed-read flow. Reproject active products at read time. All four
themes consume the same content; private full-page Store query destinations open
collection lists, individual collections and selected-product displays. Product
detail/checkout and general Pages remain deferred; no public publishing is added.

### ONLINE-STORE-6 — Atelier Studio contract (2026-12-08)

The fourth private storefront renderer uses saved `themeId: atelier`. Optional
`atelierBackgroundColor`, `atelierAccentColor`, `atelierSoftColor`,
`atelierFontPair`, `atelierImageUrls` and `atelierImageStorageKeys` reuse the
existing Store-scoped Homepage JSON and authenticated draft API. Image arrays
have exactly four positions. HTTPS URL, upload existence/type/size, same-Store
asset ownership, stable storage keys, expiring read URLs and optimistic draft
version checks apply. Existing Store purge covers these asset records/keys.
Older drafts receive Atelier defaults without a migration. Store catalog,
branding and contacts use the existing projections. The reference CSS is scoped
to the renderer; campaign images and licensed fonts are served locally, and
the reference's analytics scripts and simulated commerce actions are excluded.

### ONLINE-STORE-2 — Draft API and isolation (2026-12-07)

The SelfX API owns Homepage drafts under
`/api/v1/admin/stores/:storeId/storefront/homepage`. Reads require Store resource
`stores.view`; writes require `stores.update`. Existing session, impersonation
and Store RBAC checks apply before every read/write. Writes validate bounded
text, HTTPS image URLs and same-Store active native product IDs, use optimistic
versions, and record the actual actor in audit logs. Responses are private and
uncached. The full-page Store view requires Store authentication and does not
expose Store data through a public route.
The first theme is Juice Textiles, adapted from the user-provided Juice HTML
export as a scoped React renderer. It retains the internal `frontkit` identifier
for existing saved drafts; the old landing iframe is no longer rendered.
The original campaign photos and Instrument Serif / Roboto Mono fonts are
served locally. Store branding, hero/craft copy, ten campaign image slots,
the editorial image and selected native products use the existing private API.
The root route directs staff to login instead of the old landing page.
Store-specific hero settings are saved in the private draft JSON column.
The same Store-scoped JSON also stores a validated font-pair identifier and
palette colors. The authenticated storefront applies those values to its other
sections; existing draft rows receive theme defaults without a new migration.
The second private theme, Vastra, uses the same authenticated draft API and
product projection. Its theme identifier is validated and stored in the existing
Store scoped hero settings JSON, so no additional database table is needed.
Vastra's eight image slots and palette are separate from Juice's campaign images and
palette within that JSON. Asset ownership, HTTPS and upload validation apply to
both image sets.
Unknown and older identifiers fall back to Theme 1 (Juice Textiles). The full page Store view
selects the renderer from the saved identifier; it never trusts a query string
to choose another Store's content.
Juice-specific palette and font-pair fields are optional and validated within
that JSON. Older drafts use the Juice defaults without overwriting saved copy,
image keys or the other themes' palettes. External scripts, analytics, fictional
addresses, newsletter success simulation and unavailable bag controls from the
reference are excluded. Search filters only the authenticated Store projection.
The authenticated `assets/upload-intent` endpoint requires `stores.update` and
creates a Store-owned asset record plus a short-lived signed upload URL. Drafts
retain storage keys instead of expiring signed URLs. Save verifies that uploaded
objects exist, are supported images and belong to the same Store; reads issue
fresh signed preview URLs. The Store purge includes these asset rows and keys.
Pasted external image URLs must use HTTPS. Loopback HTTP is accepted only for
signed local object-storage previews backed by a Store asset key.

### CUSTOMER-MOBILE-32 — Store product barcode details and Try-On (2026-12-02)

The customer barcode lookup returns public details for active or inactive Store
GARMENT products from active Stores; the response independently states whether
Try-On is currently available. Only active, Try-On-enabled products may start a
run. Imported products receive a stable SelfX EAN-13 code from the Store's
existing sequence; sync backfills missing codes without overwriting them.
Commerce-source barcode values remain separate aliases in external mapping
metadata. Ambiguous aliases must not resolve arbitrarily. Store-sponsored
generation still requires a customer-owned active Store visit matching the
product Store; server-side payer and entitlement rules remain authoritative.
Snapshot the SelfX product code, name, Store name and price on the run and saved
look so later catalog edits or deactivation do not erase identification details.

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

### CONTENT-REPORTS-2 — Mobile reporting integration (2026-11-24)

Reuse customer bearer authentication/session refresh and the existing reporting
endpoint. Send only result asset ID, stable reason and optional comment; validate
the receipt before showing success. Never upload another image copy or invoke
providers. Existing backend authorization/retention apply. See `CONTENT-REPORTS-2.md`.

### CONTENT-REPORTS-1 — Reporting API and authorization (2026-11-23)

Add customer-owned, rate-limited, duplicate-safe report submission and paginated
platform review APIs. Central platform View/Manage permissions guard all review
and private result-preview endpoints, including during impersonation. Review
updates use optimistic concurrency and safe audit metadata. See `CONTENT-REPORTS-1.md`.

### Customer signup/reset feedback and code limits (2026-11-15)

The user approves explicit customer account-existence feedback for signup and forgot password, accepting that it reveals registration status. Signup/verification and reset each allow five requests per email per 15 minutes, with a 60-second cooldown and existing IP/guess protections. Rejections return explicit errors and preserve earlier proofs/codes. See docs/CUSTOMER-AUTH-CODE-FEEDBACK.md; this supersedes earlier generic-response requirements for these flows only.

### Public customer account deletion (2026-11-13)

The approved customer-only public deletion page and verified email-code pathway are documented in docs/CUSTOMER-ACCOUNT-DELETION-WEB.md. Reuse existing deletion/anonymization and media cleanup; keep merchant/staff boundaries and mobile reauthentication unchanged. Deletion codes use a separate purpose, durable rate limits and explicit confirmation. Retained-record deadlines require product/privacy confirmation; deployment and public acceptance remain release checks.

### MAIL-2 — Branded responsive email rendering (2026-11-01)

Send HTML and plain-text alternatives through the existing SMTP sender and
encrypted MailJob outbox. Use a shared email-safe SelfX layout for outgoing
SelfX messages, escaping subject/body content before rendering. Customer
verification, email sign-in, password reset and password-change messages add
purpose-specific content; codes/links, expiry, account enumeration, token
validation and retries keep their existing contracts. Load the official logo
from `/brand/selfx-logo.png` under the validated configured public web origin;
fall back to a text wordmark when no safe origin is configured. Do not add a
schema, provider or separate mail service.

### CUSTOM-CREDITS-1 — Mobile custom credit price (2026-10-29)

`custom_credit_plans` uses the MOBILE row with a currency, fixed unit price and active state. Admin plan writes use optimistic version checks and transaction locks. A mobile custom purchase resolves the active MOBILE plan in the order transaction, computes quantity × unit price server-side, and snapshots the plan ID, quantity and amount. Regular Mobile Plan checkout uses that plan's stored total. The earlier STORE enum value is retained only for data compatibility; the API rejects Store custom-plan reads, writes and quotes. The earlier `shared_credit_prices` table is retained only for migration compatibility and is no longer read or written by the application.

### CUSTOMER-MOBILE-17 — Shared credit price (2026-10-29)

`shared_credit_prices` stores the versioned INR unit rate. Admin updates use an optimistic version and transaction lock, then update INR Store per-credit plan terms and rate history for future cycles. Mobile plan listing derives totals from the current rate. Mobile checkout accepts exactly one plan ID or a custom quantity of 1–1,000; the API computes and snapshots the exact total. Client-supplied prices are never accepted.

### CUSTOMER-MOBILE-15 — Shared demo collection (2026-10-28)

Serve a fixed allowlisted demo catalog through the authenticated SelfX API. Resolve selected garment/model image bytes server-side, then use the existing consented session upload path with seven-day retention and central generation/credit admission. Reject unknown IDs and Store-session demo use. No merchant catalog or database structure is added. See `CUSTOMER-MOBILE-15-DEMO-CATALOG.md`.

### CUSTOMER-MOBILE-14 — Interests and saved avatar (2026-10-28)

Reuse private account-photo storage with explicit PROFILE/SELFIE/FULL_BODY kinds and versioned consent. Preserve framing and ownership/security-version checks. Copy saved full-body references through the consented session upload service into temporary seven-day inputs. Persistent avatars use a separate prefix. Provider, quota and tenant boundaries remain central. See `CUSTOMER-MOBILE-14-AVATAR.md`.

### CUSTOMER-MOBILE-12 — Google linking and editorial welcome (2026-10-28)

Derive Google email authority from server-verified Gmail/Workspace claims and require matching verified SelfX identity proof. Serialize provider/email/account linking and preserve existing identities, entitlements and status checks. Bundle the new welcome bitmap offline. See `CUSTOMER-MOBILE-12-GOOGLE-AUTO-LINK-COVER.md`.

### CUSTOMER-MOBILE-11 — Email/mobile authentication (2026-10-27)

Extend customer password lookup to canonical numbers, preserving verified ownership precedence and rejecting ambiguous unverified contact aliases. Add authenticated recent-session Google linking, native Android OAuth client fallback, atomic ten-second SMS admission and sanitized stage/error diagnostics. See `CUSTOMER-MOBILE-11-AUTH-METHODS.md`.

### CUSTOMER-MOBILE-10 — Reference-led welcome and authentication (2026-10-27)

Use bundled editorial assets and a Flutter theme scoped to onboarding/authentication. Reuse existing customer controller, local completion preference, authentication APIs and 20-language catalogs. No new backend, credentials, media access or dependencies. See `CUSTOMER-MOBILE-10-WELCOME-AUTH.md`.

### CUSTOMER-MOBILE-9 — Compact profile settings (2026-10-27)

Use versioned profile-photo consent and nullable expiry for persistent profile pictures. Preserve existing private storage, owner checks, validation, deletion retries and race protection. Preserve the recorded retention of legacy uploads; do not change Try-On image cleanup or Firebase configuration. See `CUSTOMER-MOBILE-9-PROFILE-SIMPLIFICATION.md`.


### CUSTOMER-MOBILE-8 — Native Firebase wiring (2026-10-27)

Resolve native Firebase Core options when optional platform-specific Dart options are absent. Fail closed on invalid explicit settings, unsupported platforms or project/app identity mismatches. Keep transient phone auth separate from push and retain disabled auto-collection/registration until opt-in. Refresh stale server capabilities before SMS admission. See `CUSTOMER-MOBILE-8-FIREBASE-WIRING.md`.


### CUSTOMER-MOBILE-7 — Profile and header (2026-10-27)

Reuse existing customer auth and language/credit APIs. Store profile-photo ownership and durable consent separately, validate/decode/normalize selected images, expose only authenticated owner-scoped content, and delete photos on replacement/removal/expiry. Use the existing private storage and seven-day customer-photo retention. Firebase and provider flows remain unchanged. See `CUSTOMER-MOBILE-7-PROFILE-HEADER.md`.


### CUSTOMER-MOBILE-6 — Country and account UI (2026-10-27)

Use bundled country/phone metadata and a shared Flutter phone field to normalize the existing international-number contract. Persist manual country preferences locally; infer initial region from OS locale without location permissions or network lookup. Read version/build from installed metadata. Backend verification, Firebase setup and authorization remain unchanged. See `CUSTOMER-MOBILE-6-ACCOUNT-UI.md`.

### CUSTOMER-MOBILE-5 — Email and phone codes (2026-10-27)

Extend the central customer auth service with request-bound, single-use email code login and Admin-SDK-verified Firebase phone proofs. Keep SelfX sessions/authorization authoritative. Enforce project, revocation, verified phone, recent authentication, unique ownership and durable request/attempt limits. Phone remains unavailable without explicit server/client configuration. See `CUSTOMER-MOBILE-5-OTP.md`.

### Customer account password minimum (2026-10-27)

Enforce 8–128 characters for customer signup/reset in API DTO validation and Flutter forms. Update all bundled language hints/errors consistently. Preserve existing hashing, email verification/reset codes, rate limits and session revocation; no schema migration or forced password change is needed.

### CUSTOMER-MOBILE-4 — Customer languages (2026-10-27)

Use Flutter localization delegates with bundled offline customer catalogs, safe placeholders and localized dates/numbers. Reuse Customer.language with a centralized API allowlist; signup accepts an optional supported language and profile updates stay customer-owned. Use native RTL and directional layout. Record consent presentation language/version/wording in the existing durable consent statement alongside the canonical policy. Notification/consent copy is generated offline for the API from the app catalogs. No runtime translation service or new schema is required. See `CUSTOMER-MOBILE-4-LANGUAGES.md`.

### CUSTOMER-MOBILE-3 — Customer services and distribution (2026-10-26)

Add central customer public configuration/update endpoints, private customer-owned notifications and encrypted session-bound device registrations. Persist look-ready inbox and bounded leased delivery jobs atomically with results. Transfer devices through session refresh; revoke on opt-out/sign-out/deletion and check ownership/session before delivery. Optional Firebase HTTP v1 delivery remains server-side and inactive without configuration. Reuse the APK registry/validator with package-and-architecture recommendation scope. Native Android checks installed identity; iOS minimum becomes 15 for resolved SDK dependencies. See `CUSTOMER-MOBILE-3-SERVICES.md`.

### CUSTOMER-MOBILE-2 — Working Try-On, free trial and Store QR (2026-10-26)

Reuse canonical TryOnSession, TryOnAsset, TryOnLook, KioskTryOnRun and the central provider-neutral TryOnExecutionService. Add explicit customer ownership/consent, a one-time personal trial wallet, customer row locking, request idempotency, atomic result/credit settlement, Store QR token hashing and Store-owned sponsorship through shared merchant billing. Customer asset access is owned, private and short lived; retryable cleanup uses separate customer-mobile/inputs and customer-mobile/results prefixes. Store plan MOBILE means Store-sponsored QR and is distinct from personal billing. The separate mobile_plans catalog is administered with platform pricing permissions; only active plans are returned to authenticated customers. Catalog visibility does not change the customer credit wallet until verified purchasing is implemented. See CUSTOMER-MOBILE-2-IMPLEMENTATION.md for contracts and deployment requirements.

### Android release signing (2026-10-26)

Both Flutter apps load explicit private signing properties, optional store type
and a referenced keystore. Release tasks reject missing configuration/files;
debug tasks remain independent. Private keys/properties stay out of Git, Docker
and Flutter assets. Preserve the kiosk's verified existing certificate for
installed APK compatibility, explicitly documenting its legacy debug identity;
the customer app gets a separate release identity. This does not implement app
updates, change OAuth/backend configuration or build APKs. See
`docs/ANDROID-RELEASE-SIGNING.md` for the local setup and public fingerprints.

### Top-level Flutter app directories (2026-10-26)

The customer app lives at repository-root `mobile/` and the kiosk app at
repository-root `kiosk/`. Both stay standalone Flutter applications outside npm
workspaces, using the existing SelfX backend and their existing package/device
identities. This is a directory reorganization: update relative tooling and
documentation paths, preserve local configuration/signing files and existing
build outputs, and regenerate local Flutter dependency metadata after moving.

### Customer app bundled API origin (2026-10-26)

The customer Flutter app loads its default SelfX API origin from the packaged `assets/config/production.json` (`selfxCustomerApiBaseUrl`), using the same production origin as kiosk bootstrap configuration. `SELFX_API_BASE_URL` remains an optional build-time development/staging override. Load configuration before constructing the customer API/controller and preserve the safe configuration-error screen on missing or malformed assets. Existing customer API validation remains authoritative for HTTPS, origin-only URLs, credentials/query/fragment rejection and explicitly opted-in local development. Bundle only the public server address; no secrets, backend activation, SMTP/OAuth changes or APK builds are included.

### Shared web reads and progressive metrics (2026-10-25)

Web access context uses a bounded browser-memory cache scoped to the API origin, access token and exact resource route. Current Store/platform/effective permissions expire after 15 seconds; matching Store, usage and commerce overview reads share only in-flight requests. Never persist this cache or enable shared/server HTTP caching for private responses. Clear it on session/token changes, writes, access denial, permissions/impersonation/Store events, focus and explicit Refresh. Invalidated in-flight reads must not repopulate the cache. Backend authorization and billing admission remain authoritative.

Reuse permissions supplied by the current-Store contract. Dashboard current usage publishes before comparison/resource responses, retaining scope/request fencing and independent failure states. Shopify connection content publishes before secondary billing data. Product search debounces 300 ms, reloads only its product list for filter/page changes and fences older responses; unchanged Store details/permissions load independently, with explicit refresh and access invalidation. No backend schema, quota, payment or retention behavior changes in this slice.

### Customer password-change security notification (2026-10-25)

Successful customer password resets atomically queue a separate "Your SelfX password was changed" message to the account's registered email alongside the credential update and session revocation. Invalid, expired or replayed codes and rolled-back transactions must not queue this notification. Use the existing encrypted MailJob outbox with a 24-hour expiry and bounded background retries; never send SMTP inside the password transaction or include passwords, codes or reset tokens in the message. This security notice is independent of optional notification preferences and remains deliverable after the reset code is consumed.

### Shared web tooltip and dashboard presentation boundary (2026-10-25)

Centralize tooltip contrast tokens, surfaces and collision-aware shadcn/Base UI primitives inside `packages/ui`. `ControlTooltip` composes the existing element through render props, preserving refs/events and avoiding nested buttons or extra layout wrappers. Tooltips use accessible descriptions without replacing control names; action handlers remain disabled when a tooltip explains a disabled action. Shared Buttons convert native titles and icon action labels into styled tooltips, with an explicit opt-out for composed cases. Shared UI/theme providers supply the delay context. Normal and Mobile dashboards share Capitalio panel/metric components instead of separate lookalike implementations. This presentation-only update does not change backend metrics, permissions or billing.

### Dashboard sidebar switch and mobile metrics (2026-10-25)

Reuse the shared @selfx/ui shadcn Switch and sidebar shell with optional typed dashboard-switch props. Business remains /app/dashboard; /app/dashboard/mobile is the separate mobile view. The route determines the current type without local-storage persistence. Keep links and switch separate interactive siblings and respect reduced motion. GET /api/v1/admin/mobile-dashboard/summary requires a staff JWT and platform USAGE_VIEW on the server. Merchant analytics and customer JWTs never grant access. Return only global customer aggregates from a repeatable-read transaction; expose no names, emails, photos, sessions or secrets. Disabled customer auth returns available=false/null counts before touching customer tables. Customer sign-in and successful refresh update the existing lastActiveAt field; recently active is a latest-activity snapshot, not historical DAU. No new persistence, personal billing, generation or sponsorship is introduced.

### CUSTOMER-MOBILE-1 — Customer identity and native boundary (2026-10-25)

'mobile' is a standalone Flutter Android/iOS app outside npm workspaces and independent of kiosk presentation. It uses only SelfX's API; no AI provider keys, merchant credentials or backend secrets belong in Flutter. Customer auth lives under '/api/v1/customer', disabled by default with 'SELFX_CUSTOMER_AUTH_ENABLED=false'. Enabling requires a distinct long 'SELFX_CUSTOMER_JWT_SECRET', encrypted platform SMTP outbox configuration and provider client allowlists. Customer JWTs use issuer selfx, audience selfx-customer and typ customer_access; database customer/session/security version checks are mandatory. Staff JWTs and authorization remain separate.

Email signup/recovery use durable encrypted outbox jobs and expiring single-use eight-digit codes stored as keyed hashes, protected by durable per-IP/per-address limits. Signup verification additionally requires an opaque proof bound to the latest registration/password, preventing activation of a pre-registered attacker's password. Password changes revoke all sessions. Refresh tokens are opaque, hashed at rest and rotated in serialized transactions; predecessor replay revokes its family. Native storage retains only the refresh token in Keychain/Android secure storage; access tokens and verification proofs remain in memory. OAuth ID tokens are verified on the server with allowed audiences, verified email and issuer; Apple additionally binds a single-use server nonce. Matching email never automatically links identities.

Profile mutations derive customer identity from the live session. Deletion requires password/provider reauthentication, revokes sessions, removes identities and anonymizes the account. Notification preferences are stored; push delivery is not implemented. Onboarding is available offline. Auth failure and logout remove protected routes and discard late requests.

Customer-mobile generated saved results have an approved future 30-day retention purpose; original uploads/derived inputs remain at most seven days. Implement that purpose, ownership, private delivery and cleanup together with generation in the next slice. Do not weaken current seven-day cleanup. See 'CUSTOMER-MOBILE-1-IMPLEMENTATION.md' for activation and verification.

### WooCommerce native Try-On block styling (2026-10-25)

Register `selfx/try-on` through shared WordPress `block.json` metadata. Use native block supports for theme-aware color/gradient, typography, spacing and borders, `useBlockProps` for an inert editor button preview and `get_block_wrapper_attributes` for the actual server-rendered submit button. Store appearance and optional plain-text label in block attributes, with no new SelfX persistence or API. Keep styles isolated from the surrounding launch form, shortcode/automatic placement and other block instances. Preserve server-side product eligibility, nonce, credential isolation and launch authorization. Existing blocks without attributes retain the default label.

### Scope-aware dashboard performance (2026-10-25)

Use the existing authorized usage-summary Store rollups for platform dashboard Store performance and product rollups for a selected authorized Store. Store rankings must use grouped database counts across the complete requested time window, independent of the 10,000-run detail/metadata sample. Count generated results, all/completed/failed attempts and downloads using the existing usage definitions and filters; preserve the explicit unassigned Platform fleet bucket. Store success rate is completed attempts divided by all attempts, unavailable for zero attempts. Continue existing Platform USAGE_VIEW and Store analytics authorization; showing a Store metric does not grant Store resource or navigation access. No schema change is required.

Dashboard mapping, mobile/desktop rows and safe CSV exports follow the current resolved scope. Platform views must not fall back to product rows when Stores are empty. Selecting a Store retains the date range and uses the existing authorized Store filter; late/denied/failed loads cannot leave previous rows or exports available. View products from a platform-selected Store uses that Store's explicit catalog route.

### Shared commerce monitoring and Shopify layout (2026-10-25)

Reuse the WooCommerce monitoring implementation for `GET /api/v1/admin/integrations/shopify/overview`, with the same Platform/Store authorization, validated search/health filters, bounded pagination and global matching totals. Filter integrations and durable successful-generation usage to SHOPIFY. Return normalized myshopify.com domains rather than opaque Shop GIDs or private metadata. Search stored shop domains as well as Store/shop names. Shopify's existing sync metadata records both successful and failed attempts; only a COMPLETED receipt may populate the last-full-sync date. No billing, connection ownership, OAuth, sync execution or persistence contracts change.

Share authenticated commerce overview/navigation orchestration between Shopify and WooCommerce, retaining separate channel-specific detail actions. Guard Shopify OAuth/sync controls with integration management and Store product management, matching the existing API requirements. Keep disconnect confirmation and server billing restrictions. Permission/impersonation changes and navigation clear the prior Store's UI; late responses cannot repopulate it. Optional plan/credit diagnostics require their existing APIs and must not block integration viewing when unavailable.

### WooCommerce platform monitoring (2026-10-25)

Provide a paginated, searchable WooCommerce operations overview through `GET /api/v1/admin/integrations/woocommerce/overview`. Unscoped queries require Platform INTEGRATIONS_VIEW or INTEGRATIONS_MANAGE; Store queries require the existing server-side Store integration permission. Do not require unrelated STORES_VIEW authority or return credentials, token hashes, link state or arbitrary integration metadata in the overview. Count active parent product mappings, excluding variants, and successful WooCommerce generations from durable BillableGeneration records over the last 30 days, independently of credits consumed or billing mode. Summary counts cover all matching Stores rather than the current page. Connection health reflects Store status, integration status and an unexpired credential, not proof that WordPress is reachable.

After a WooCommerce full scan finalizes successfully, save `lastCatalogSyncAt` in existing integration metadata inside the catalog transaction, preserving other metadata. Incremental batches, partial scans and rolled-back syncs do not advance this receipt. Existing connections without a receipt remain unknown until a completed full sync; never substitute connection updates or source snapshot dates. WordPress retains local retry/progress reporting. No migration is needed.

### Capitalio dashboard adapter (2026-10-25)

Keep reusable Capitalio-derived visualization components, chart types, icon artwork, scoped styling and MIT attribution inside `packages/ui`, exported through public `@selfx/ui` APIs. Use the existing SelfX Card, Button, Table, Progress, Badge and dialog primitives. The web app owns authenticated scope resolution, API requests, comparison-window mapping and CSV export. Recharts 3 supplies visual charts; no parallel component framework, new persistence, provider calls or external analytics service is introduced.

Resolve platform/Store access before data requests, preserve server-side tenant checks and gate usage by analytics permission/entitlement. Gate catalog, staff and kiosk requests independently; pagination totals supply full catalog/team counts. Render only the snapshot matching the current token, scope, range, refresh and access version. Discard late responses and invalidate context on permission/impersonation events. Growth compares equal adjacent time windows; absent or zero prior volume yields an unavailable comparison. Export only the currently authorized aggregate data; quote CSV fields and neutralize spreadsheet formulas in external names.

### Commerce recovery and Shopify billing (2026-10-25)

The embedded Shopify Plans tab loads the active Shopify-compatible catalog independently of local connection-health diagnostics. Catalog reads retain Shopify app service authentication and shop-domain validation, but do not require a connected Store. Current subscription/credit reads retain active Store/integration authorization. Catalog and credit failures are independent, visible and retryable in the embedded app; unavailable balances must not appear as zero. A catalog failure preserves a successfully loaded current plan. Buying/upgrading uses existing Shopify approval and cancellation remains an authenticated backend action.

Shopify full scans persist cursors and snapshot timestamps, acknowledge each page before checkpointing, and finalize only after a complete scan. Bounded server schedulers run without an open merchant browser; OAuth and embedded connections have distinct recovery owners. Database leases fence competing workers and retries back off to six hours. Signed proxy availability checks fail closed without creating sessions. WooCommerce limit settings are credential-scoped and centrally enforced, including existing sessions. Reconnect retains the approved Store identity.

The authenticated Shopify server creates native 30-day approvals from frozen central plan terms using APPLY_ON_NEXT_BILLING_CYCLE. SelfX verifies native IDs, status, test mode, prices, usage terms/cap and periods before activation; return parameters and webhook bodies are not proof of payment. Currency changes while a paid plan is active are rejected because Shopify cannot defer them. Usage admission reserves the shared approved cap under the existing billing lock; result completion creates one durable financial charge and retry-safe Shopify receipt. Cancellation, uninstall and redaction stop paid access. Store archival/deletion and generic disconnect require live approvals to be cancelled first. Existing manual SelfX activation cannot silently replace Shopify-managed billing. Billing is feature-gated pending native test-store acceptance. Shopify's generated Prisma client is isolated from the central API client.

### Shopify first-party visitor binding (2026-10-25)

Shopify app proxies strip cookies and follow HTTP redirects. After signed proxy authentication, return a no-store HTML browser-navigation bridge to SelfX with a fallback link. Ignore Shopify launch visitorToken input. The SelfX web same-origin POST /try-on/commerce/visitor forwards only its dedicated browser cookie to the central capability visitor endpoint, including when normal browser API traffic uses a separate origin. Backend-generated opaque cookies are HttpOnly, Secure in production, SameSite=Lax, host-only, with a one-year maximum age; persist only a Store-specific digest. Bind each Shopify capability once before consent/upload/generation; mismatch and unbound legacy sessions with runs require a new launch. WooCommerce retains its WordPress-side identity. Serialize quota admission by Store with a PostgreSQL transaction advisory lock; recheck idempotency and limits, debit credits and insert the run in one transaction, then execute after commit. Idempotent credit grants use conflict-safe inserts without aborting transactions.

### STORE-ARCHIVE-INTEGRATIONS — Atomic connection release (2026-10-23)

Store archival atomically changes tenant status, disconnects all integrations, removes encrypted provider credentials, revokes active integration tokens, invalidates pending OAuth/link sessions, clears external account identity and Shopify shop-domain metadata, and archives imported mappings/products. Clear mapping source freshness so an unchanged product can be imported again after restore and fresh authorization. The Store status row lock serializes archival with OAuth linking and catalog sync so in-flight work cannot restore a released connection. Existing archived Stores receive the same cleanup through data migrations; audit events retain connection type and actor without secrets.

### COMMERCE-TRYON-2 — Try-On-only website integrations (2026-10-23)

Use one CommerceStorefrontTryOnService behind existing Shopify and new WooCommerce controllers. Woo plugin uses server-side scoped credentials (catalog:sync + tryon:create), eligibility checks and a short-lived fragment launch. Reuse the existing capability/session/asset/credit/provider pipeline, attribute Woo runs to WOOCOMMERCE, record versioned consent before upload/generation and enforce tenant/plan/product state. Pin validated public DNS addresses for bounded catalog image fetches and redirects. A unique hashed session/request key prevents concurrent duplicate generation. Import parent references only; server-side imported-product mutations/purchases remain blocked.

### WOO-1 — Website catalog to Store/kiosk sync (2026-10-22)

Reuse integration token authentication, GET /api/v1/integrations/me, normalized catalog sync and Store-scoped kiosk queries. WordPress verifies context and website binding; keep an AES-GCM encrypted token derived from WP salts, validated HTTPS origin, no redirects, nonce/capability controls and safe errors. Action Scheduler (cron fallback) delivers bounded cursor batches with a fixed server snapshot, durable change coalescing, deletion tombstones and retries. Finalize only after a complete acknowledged scan. Serialize SelfX batches per integration using a PostgreSQL advisory transaction lock; never regress lastSeenAt or archive source changes newer than the snapshot. No customer data or AI execution is added to WordPress.


### MAIL-2 — Automatic templates and controlled outgoing mail (2026-10-22)

Extend the encrypted PostgreSQL MailJob outbox and shared MailModule. Enqueue Store/purchase messages in the domain mutation transaction, with event/recipient digest uniqueness, immutable rendered snapshots, bounded retry/expiry and stable SMTP Message-ID. Never send SMTP within business transactions. Record disabled/unavailable mail as skipped. Persist versioned template overrides in platform_settings, validate permitted variables and headers, and render plain text. Superadmin-only APIs deny active impersonation; SMTP writes require explicit confirmation. Custom sends use a per-request UUID, configuration version and rate limiting. History exposes masked recipients and safe status metadata only. SMTP acceptance is not proof of inbox delivery or an exactly-once external transport guarantee.


### ROLES-3 — Restore shared defaults and configurable Staff grants (2026-10-22)

Remove the hardcoded Staff administration grant restriction. Use the backend-owned Store permission registry for both roles and retain Superadmin/STORE_ROLES_MANAGE authority, impersonation denial, version checks, tenant membership/status, plan checks and final-Admin protection. Store Admin core administration permissions remain required. Reads and startup never reseed saved role maps.


### PRODUCTS-EDITOR-1 / SHOPPING-3 — Product options and kiosk purchasing (2026-10-21)

Extend the shared ProductStockService and device-authenticated SelfX commerce/payment APIs. Colour upload keys must belong to the authorized Store; image metadata is persisted once per normalized colour and signed read URLs are generated for responses. Kiosk catalog responses provide minimum effective price and a variable-price flag without duplicating product rows. Stock changes advance catalog revision. Actual production order payments require SELFX_PHONEPE_CHECKOUT_ENABLED=true independently of the optional verification switch, enabled Platform gateway policy, selected confirmed Store account, a validated production endpoint and HTTPS callback origin. Encrypt an immutable account/endpoint snapshot per attempt. Reuse backend reservations, idempotency, immutable totals and verified/late payment handling. No provider credentials or payment state authority enter the APK.


### PRODUCTS-RBAC-1 — Product mutation permission enforcement (2026-10-21)

Resolve catalog writes from effective Store resource permissions, never from role
names or Platform bypass alone. Existing products.manage checks protect product
create/update/delete, image upload, imported eligibility, kiosk catalog sync and
stock/pricing changes. Preserve initial defaults and saved global revocations.
On permission refresh, close unauthorized editing dialogs. A denied write must
remove stale mutation controls. Stock viewers receive text/table presentation,
with no editing inputs or save actions. No schema/default-reset migration is
required.

### BILLING-STORE-1 — Usage scope enforcement (2026-10-21)

Retain permission checks before usage queries: global usage requires Platform
USAGE_VIEW, and Store usage requires current Store analytics permission. Store
event/run queries retain the tenant predicate even with a kiosk filter. Scope
current kiosk metadata lookup to the requested Store and omit unmatched kiosk
rows from Store responses, including reassigned devices referenced by historical
activity. Preserve historical totals. No migration or new persistence is needed.

### AI-PRIVACY-1 — Provider metadata stays server-side (2026-10-21)

Remove AI provider/model rollups from usage response DTOs and queries, and remove
provider identity, model and cost metadata from shared Lab response telemetry.
Retain backend provider adapters, run attribution, prediction IDs and database
diagnostics. Sanitize stored Try-On failures when constructing response/webhook
payloads and direct ApiErrorException failures at the HTTP boundary, preserving
status, stable SelfX codes and useful image validation guidance. Do not apply AI
error sanitization to authentication or payment configuration routes. Temporary
Lab/legacy kiosk image responses fetch remote adapter outputs server-side and
return inline images; bound transfer time/size, validate remote bytes and reject
insecure URLs/redirects. Production assets retain existing authenticated SelfX
delivery, retention and tenant checks. No persistence migration is required.
This supersedes earlier client-visible provider/model telemetry contracts.

### APPS-1 / REGIONAL-1 — Implementation boundaries (2026-10-21)

APK administration uses central NestJS APIs, APP_RELEASES_VIEW/MANAGE permissions,
private object storage and immutable release metadata. Platform managers first
create an expiring upload intent, upload directly to private object storage with
a short-lived signed PUT URL, then complete the intent. The API verifies the
stored object size and queues a durable database-backed validation job; workers
claim jobs with leases and retry transient storage/tool failures. Persist upload
status so the dashboard can poll across reloads and API restarts. Expire abandoned
intents and delete their staged objects. The object-storage bucket must allow
browser PUT requests from configured SelfX dashboard origins with the APK
Content-Type header. Validate uploads (200 MiB maximum) with Android aapt badging
and apksigner signature verification. Built-in
SelfX apps require their configured package and pinned release-certificate
SHA-256. A platform manager may register a companion app on its first validated
upload; the APK package and signer SHA-256 become immutable trust anchors for
later versions. Derive version, build number, minimum SDK and ABI from the APK,
never client claims. Bound inspector execution, clean temporary files, reject
split/debuggable/unsupported-ABI packages and keep new objects as drafts.
Identical SHA-256 retries return the same release. Unique
package/versionCode/architecture rejects conflicting bytes. Serialize lifecycle
changes with PostgreSQL advisory locks, optimistic revisions and a unique partial
recommended-per-app-and-architecture index. Reject publication downgrades
relative to currently published matching builds. Audit lifecycle mutations.
Lists retain UUIDv7 cursor pagination for existing clients and also support
bounded numbered pages with totals for the admin Apps & Downloads interface.
The shared authenticated Apps & Downloads catalog
exposes published installers to dashboard roles. Each published release
receives an opaque, release-scoped SelfX download URL valid for at least 24
hours. The public short-link route checks that the release is still published
and the link has not expired, then redirects directly to a fresh 24-hour
private-storage download URL. Publishing a newer build for the same package and
architecture revokes the prior short link; retiring or deleting a release also
revokes it. Manager-only deletion removes a built-in APK release and its upload
records, or a companion app with all its APK releases, upload records and
private storage objects. Preserve immutable audit records and reject deletion
while an associated upload is awaiting transfer or validation.
Drafts remain available only to authorized Platform managers through a 24-hour
signed storage URL. Storage signing must serialize the exact AWS SigV4 canonical
query string returned to the client so spaces remain `%20` and signatures are
not changed by `+` normalization. Platform APIs continue to enforce
APP_RELEASES_VIEW/MANAGE for release history and lifecycle actions. The platform
page begins empty, creates app records from successful first APK uploads, and
shows one card per immutable APK release; APK version metadata is not manually
entered. Store-specific kiosk download endpoints recheck membership, status,
kiosk permission and entitlement before returning the release-scoped SelfX
short link.
Build SelfX Mobile release APKs with `mobile/tool/build_release.ps1` so the
Android build number advances automatically; the API continues to derive the
published version name, build number, architecture, minimum SDK, size and
checksum from the signed APK itself.
Platform release history includes uploader identity; Store views omit it and object
keys. Native tools, Java and a pinned release signer must be configured on each API
host; fail closed if unavailable. Distribution does not implement remote updates.

Regional preferences use the authenticated /api/v1/account/regional-settings GET
and PATCH endpoints, never a client-supplied target user id. Validate supported
date/time enums and Intl-recognized time zones. Load/reset preferences with staff
session identity, and update reactive shared date components after Save. Persist
timestamps in UTC. Date-only report buckets retain their original date instead of
being shifted to the user's timezone. Public kiosk/customer clocks are independent.

### AUTH-GOOGLE-1A — Explicit callback redirects (2026-10-21)

Every Google callback navigation outcome must explicitly send HTTP 302 with its
Location header, including login completion, account linking, cancellation and
failure. NestJS initializes the response status to 200; Fastify preserves that
status when redirect is called without an explicit code. An empty 200 response
with a Location header is not a browser redirect. Preserve existing cookie and
session controls; disabled Google authentication continues to return 404.

### AUTH-GOOGLE-1 / DEV-PLATFORM-1 (2026-10-20)

Use backend Google OIDC authorization-code exchange with PKCE S256, nonce,
audience/issuer/signature/expiry and verified-email validation. Persist hashed
single-use state/browser binding with a ten-minute expiry. Keep Google tokens
transient; identify accounts by provider/subject. Existing-email linking requires
the browser-bound pending proof, authenticated matching SelfX user and fresh
password verification with unchanged credentials version. No automatic email
merge. Google-only users have null password_hash and cannot use password login
or the existing password-recovery path. Existing passwords remain unchanged.
Reuse SelfX rotating refresh sessions, suspension checks and role resolution.
Production callbacks use the public web origin through the same-origin API
rewrite; never put SelfX credentials in URLs or browser storage. Resolve the final
return destination through current access for password login/signup and Google.
Keep the feature disabled until configured, migrated and deployed everywhere.

Developer console endpoints require Platform view/manage permissions before
resource lookup. Public key authentication additionally requires a non-deleted,
active creator with current DEVELOPER_API_MANAGE authority. Store developer codes
are retired from the registry and effective maps. Device and integration
credentials use separate existing paths and retain their authorization gates.

### PAYMENTS-1K — Available Store gateway catalog (2026-10-20)

Store payment settings return gateways only when backend setup support and the
current Platform enabled policy are both true. A missing policy is unavailable.
Platform gateway administration continues to return the complete registry.
Retain saved connection metadata and selection when disabled; these are not
execution authority. Existing transaction-locked availability checks on setup,
edit, selection and new payment attempts remain mandatory. Callback/status
reconciliation uses retained snapshots independently of current availability.
Store UI defensively applies the same filter and counts only available accounts.
Remove its verification workspace mount, keeping backend verification/history
contracts and Platform testing intact. No checkout execution gate is relaxed.

### ROLES-2 — Shared Store authorization policy (2026-10-19)

GET /api/v1/admin/roles returns shared Platform and Store role definitions with
server-resolved capabilities. PUT /api/v1/admin/roles/store-roles/:systemCode/permissions
updates one global Store role in a row-locked transaction, requires current
expectedUpdatedAt, validates Store-only codes/Staff limits/essential Admin access,
rechecks Platform authority, rejects impersonation and audits before/after codes.
Store Admin and Store Staff maps live in global_store_roles and
global_store_role_permissions. All protected Store requests resolve these maps
through active, tenant-scoped membership assignments. No per-Store fan-out or JWT
authorization state is used; future Stores immediately inherit current shared maps.
Legacy store_role_permissions and store_permission_grants no longer grant or deny
effective permissions. Legacy mutation endpoints reject changes; tenant role IDs
remain for membership/FK compatibility. Plan gates remain independent. Global
assigned-user counts are distinct users per role and visible only to authorized
Platform viewers. Merchant role viewers receive read-only definitions without
cross-Store counts. Runtime permission resolution implies the module's read
permission whenever a routine manage permission is granted; Store product
management also grants Store read access. Role storage continues to use the
existing permission codes, with no schema migration. This supersedes ROLES-1
per-Store editing and ceiling behavior.

Membership role defaults are assigned explicitly in account/onboarding creation
transactions. Runtime RBAC initialization and permission reads must never rebuild
missing membership-role assignments. An intentionally empty role assignment stays
without Store permissions until an authorized role assignment is made.

Ordinary Platform Admins must pass the requested action's saved Platform permission
or hold a genuinely authorized Store membership; the Admin label grants no Store
permission bypass. Missing or inactive ordinary Platform role definitions grant no
authority. The explicit Store bypass is reserved for protected Superadmin and stays
disabled during impersonation and for membership-only resource/payment operations.

Adding a Store user with only users.invite is limited to the Store's default Staff
role. Selecting any other role additionally requires roles.assign or the existing
explicit Platform STORE_USERS_MANAGE authority used by role-assignment endpoints.
The shared add-user service checks this before creating membership/role rows, uses
the authenticated session's impersonation context, and validates active tenant-owned
role IDs for both default and explicitly selected roles.

Store Admin classification and final-active-Admin counts use only active canonical
store-admin role assignments. Historic membership role labels grant no Admin
authority and cannot count as replacement Admins after demotion. Ownership
protection remains a separate safeguard: demotion does not transfer ownership or
allow ordinary staff editing/removal of the owner. Retaining an active Admin role
is permitted even when it is the Store's final active Admin assignment.

Store user creation, role replacement and membership status/scope changes recheck
current authority inside the write transaction after acquiring the Store mutation
lock. Resolve permissions using that transaction's current account, membership,
role assignments and saved shared maps; retain the action's explicit Platform
authority where supported. Forward the authenticated session for revocation and
impersonation checks. Compatibility membership routes remain membership-only, and
owner/scope checks use the transaction's current actor. Denial writes no membership
changes or success audit records.

### PAYMENTS-1I — Shared secret-field presentation

Use public @selfx/ui SecretInput for saved-secret placeholders and optional typed
password visibility. Mask dots exist only as placeholder text, never as input
values, API payloads or stored-secret length. Reveal controls never fetch saved
secrets. Keep existing blank/omitted-secret retention and new-setup requirements.
Provider logos are local static assets. No new API, authorization or payment
execution behavior is introduced by the card/dialog presentation update.

### PAYMENTS-1H — Controlled account editing and deletion

Keep existing PUT full-configuration save for initial setup and compatibility.
Add management-only GET/PATCH/DELETE under Store /payments/connections/phonepe.
GET returns explicit editable non-secret fields plus saltKeyConfigured, never
encrypted fields or the Salt Key. PATCH accepts a blank/omitted key to retain the
current decrypted secret, validates tenant/provider/environment binding and
encrypts changes under the current key version. Require a fresh key on creation.
Use Store settings expectedVersion and the existing Store lock for stale-write
rejection and races among save, edit, delete, selection and verification start.
Identical PATCH is a no-op. Changed/re-created configurations allocate a version
above previous connection, settings revision and retained verification history.

DELETE clears active selection before removing the connection; keep payment
attempt/verification snapshots and history. Deletion works when platform setup is
disabled, but Edit/save retain platform availability gates. GET editable fields
and mutations require actual Store payment management access and cannot be used
while impersonating. Safe summaries can report VERIFIED only for independently
successful verification of the current provider/version/environment. Read-only
summaries continue to omit editable account fields and secrets. Audit deletion
and configuration saves without credentials. No new schema is needed.

### PAYMENTS-1G — Environment-specific Store verification

Extend the shared Store verification service to PRODUCTION while platform probes
remain UAT-only. Use the Store's saved environment and locked credential version;
never accept merchant routing/secrets/endpoints from the Generate request. UAT
still requires its declared access and API switch. Production requires independent
SELFX_PHONEPE_PRODUCTION_ENABLED=true and SELFX_PHONEPE_PRODUCTION_BASE_URL, the
PhonePe-confirmed base before /v3/qr/init. Supply no guessed production default.
Validate HTTPS PhonePe subdomain, canonical path and absence of userinfo, port,
query, fragment and sandbox/UAT markers. Restrict transport to exact QR/status
paths and disallow redirects. The existing v3 request/response contract is reused;
account support and mandatory fields must be confirmed with PhonePe before use.

Pin the production base with the merchant/provider/Store/signing credentials in
the encrypted verification snapshot. Later credential edits must not change the
old transaction. A changed global endpoint may pause old checks because transport
only permits the currently configured base; retain the original snapshot and do
not reroute it. Separate UAT and production execution switches remain effective
for reconciliation. Callback signature and independently matched status evidence
remain necessary for verified outcomes. Audit the actual environment. No order
execution, checkout enablement or stock changes are added by live verification.

### PAYMENTS-1F — Expiry-bounded test initialization guard

Under the existing account-scope transaction lock, block a fresh test only for
unresolved tests whose expiresAt is strictly after API time. Replaying an old
idempotency key still returns that same test, including after expiry. Keep old
transaction ids, credential snapshots, callback/status checks and reconciliation
schedules independent from new tests. Workspace responses add serverTime; the web
uses it to update the Generate/reopen decision at expiry without refresh. The API
remains authoritative. Keep UAT/readiness/permission/rate-limit gates unchanged.
Replace the indefinite unresolved-test unique index with a scope/version/deadline
lookup index. All new-test writers must retain the existing Store row lock or
platform advisory transaction lock across the expiry check and insertion.

### PAYMENTS-1E — Durable redacted payment-test diagnostics

Keep PhonePe transport, provider adapter and test orchestration separate. Classify
timeout/network/HTTP failures, bounded-response decode failures, provider rejection
and merchant/transaction/amount/QR mismatches using fixed internal codes. Retain
only numeric HTTP status, explicitly allowlisted provider codes and timestamps;
never retain raw bodies, headers, credentials, arbitrary error messages or stack
traces in diagnostic snapshots/logs. Resolve display guidance from backend-owned
messages. Persist initialization and latest status-check diagnostics separately;
clear the latest status error on a valid response and retain initialization
history for later reconciliation. Diagnostics never authorize payment success or
turn request errors into terminal payment failure.

Reuse existing Store/platform test detail APIs with additive diagnostics and
existing management permissions. Keep summaries explicitly allowlisted and omit
diagnostics/QR there. Preserve provider response matching, signatures, independent
status verification, scope, idempotency, leases and retries. Use one responsive
Store dialog for Generate/Open test; platform testing keeps its existing single
workspace dialog and consumes the shared diagnostic result view.

### ROLES-1 — One workspace, separate authorization scopes

Use authenticated GET /api/v1/admin/roles for platform role visibility and a
paginated, searchable list of accessible active Stores. Use GET
/api/v1/admin/roles/stores/:storeId for explicit Store role maps, permission
availability and server-computed editing capabilities. Actual active membership
and permissions govern merchant access; platform Store-role viewing/management
permissions independently govern cross-Store administrative access. Do not infer
editing rights from a role label or client-supplied Store id.

Reuse existing permission replacement routes with centralized hierarchy checks.
Only Superadmin may change the Store permission ceiling; other managers cannot
grant beyond it. Superadmin manages custom Platform roles; other authorized
Platform role managers cannot grant permissions they do not hold.
Store Admin delegation is restricted to the approved Staff operational set.
Disable all permission mutations while impersonating; scope reads to the target
Store. Default role maps are populated only at initial creation, never restored
on reads. Historic ordinary platform bootstrap identities resolve through the
saved canonical role map; protected Superadmin bootstrap authority is unchanged.
Lock permission replacement, audit the actor and requested codes, and accept an
optional expectedUpdatedAt for backward-compatible stale-save rejection. The new
web workspace always supplies that version and refreshes navigation permissions
after a successful save. Fixed-role visibility/editing does not depend on the
legacy location-count entitlement; user/team APIs retain their existing gates.

### PAYMENTS-1D — Shared gateway probes with Store isolation

Add /app/payments with automatic current-Store resolution and direct sidebar
navigation. Central Store RBAC exposes paymentAccess.view/manage from actual
membership, canonical Admin policy and the tenant permission ceiling. Store payment
configuration and probe controllers consume this policy without platform bypass.
Keep platform policy/testing authorization independent.

Reuse one PaymentGatewayTestsService for platform and Store probes. Store routes
use /api/v1/admin/stores/:storeId/payments/phonepe/testing plus /tests,
/tests/:testId and /tests/:testId/check. Every user-facing lookup/check includes
the explicit Store scope; authenticated callbacks use
/api/v1/payments/phonepe/stores/:storeId/tests/:testId/callback. Platform routes
cannot read Store probes. Validate decrypted snapshot tenant, provider and UAT
environment before execution; preserve original snapshots for delayed checks.
Use existing idempotency, leases, backoff, signature validation and reconciliation.
Test amount/expiry remain INR 1.00/five minutes. Gate new Store tests on active
Store, platform setup availability, confirmed UAT access, API execution switch and
valid HTTPS callback origin. Saving credentials never verifies the account.
All public paymentAvailable flags remain false.

### KIOSK-STORE-1 — Membership authorization for operational resources

Resolve product and kiosk permissions from active user, active Store membership,
canonical Store role and the Store permission ceiling, without platform bypass.
Expose actual membership permissions separately as resourcePermissions when
other Store administration still uses platform bypass. Enforce this on product
CRUD, stock, uploads, sync and Store kiosk read/configuration/lifecycle endpoints.
Shopify installation and manual catalog sync also require products.manage on
the owning Store. Remove /admin/kiosks runtime routes, the platform configuration
controller, fleet sync and id-only cross-Store assignment. Lifecycle routes use
/admin/stores/:storeId/kiosks/:deviceId; validate ownership inside transactions.
Serialize pairing by installation id and reject installations still linked to a
non-deleted kiosk, including revoked records. Re-pair through the existing Store
device record. Preserve device authentication, heartbeat and runtime protocol.
Retire all historic KIOSKS_* platform permissions even for Superadmin resolution.

### CATALOG-STORE-1 — Shared Store catalog and strict resolution

Merchant /app/products routes resolve the authenticated current Store and reuse
the same shared UI and /admin/stores/:storeId/products services as explicit Store
routes. Store visibility uses stores.view; mutations use products.manage under
the tenant ceiling. Include the safe default currency in the authorized product
listing instead of requiring access to platform settings. Platform navigation
does not expose the merchant catalog. Controlled impersonation uses target Store
context. Remove /admin/catalog runtime routes and platform catalog sync.
Retire PLATFORM_PRODUCTS_VIEW/MANAGE from the registry, effective authority,
permission lists, role responses and assignment validation, even if historic
permission rows remain. Kiosk lists, categories, revisions, snapshots and direct
Try-On/capture-requirement lookups are always bounded to Store-owned products
and categories; null Store context matches nothing. Legacy platform records are
not deleted. Transfer tooling remains explicit and requires platform access-control
and Store-update authority.


### USERS-4 — Atomic Store Admin account creation

`POST /api/v1/admin/users/store-admin` accepts Store id, current Store name,
display name, email and a 12–256 character password. Superadmin authority is
checked at the route and inside a serializable transaction. Tenant locking and
the central Admin policy reject creation when a current Admin is already linked,
including disabled accounts with a current link. Normalize and uniquely validate
email, hash passwords using the shared password service and reuse first-admin
assignment within the same transaction. Preserve Store permission ceilings and
all business data. Roll back the new user if assignment fails. Record the actual
actor in audit events without passwords or hashes; return only safe user data.


### USERS-3 — Contextual admin login management

`PATCH /api/v1/admin/users/:userId/store-admin-email` accepts Store id, account
version and email. It verifies a current Admin membership and active Superadmin
authority inside the shared account-mutation transaction. It preserves profile,
status, password and access while reusing credential/session/reset invalidation.
`POST /api/v1/admin/users/:userId/store-admin` accepts the account version, Store
id and exact Store-name confirmation. It shares controlled first-admin mutation
logic, retains existing admins, adds the canonical Admin role and audits the
actual actor. Only ownerless Stores receive first-owner bootstrap compatibility;
additional admins never receive ownership transfer. Both routes reject stale,
deleted and protected targets. The existing paginated Users API supplies account
search and current Admin discovery using the centralized Admin policy.


### USERS-2 — Deletion boundaries and fixed roles

`DELETE /api/v1/admin/users/:userId` requires Superadmin authority, a fresh edit
digest and login-email confirmation. `DELETE /api/v1/admin/stores/:storeId/users/:membershipId`
requires current Store permission and administrative membership, rejects peers
and protected targets, and confirms membership version/email. Deleted links and
accounts cannot be reactivated. Credential versions, session removal and reset
token removal invalidate deleted logins. A queued reset cannot target a newly
created account reusing a hard-deleted account's email.

`DELETE /api/v1/admin/stores/:storeId/permanent` rechecks Superadmin in a
serializable transaction, confirms exact Store name/version, locks the tenant,
deletes an explicit allowlist of tenant resources in FK dependency order, checks
cross-tenant references and preserves shared/platform users. Unexpected remaining
dependencies abort the whole deletion. The physical kiosk is retained but its
sessions are revoked and Store configuration cleared. Object keys are queued
atomically for retryable background deletion; still-referenced files survive.
Audit snapshots contain identity and Store context, never credentials or images.

Role policy recognizes two Store roles and two ordinary Platform roles plus
protected bootstrap Superadmin. Migration consolidates old assignments and
retires custom roles. Effective permissions still intersect Store ceilings.
`products.manage` separates catalog/stock work from `stores.update` so Staff
cannot acquire payment/profile administration through product editing.
See `USERS-2-IMPLEMENTATION-REPORT.md` for migration and deployment details.


### USERS-1 — Unified account administration

`GET /api/v1/admin/users` and `/users/stores` provide bounded page-based lists;
`GET /users/:userId` returns a safe edit snapshot and concurrency digest.
`PATCH /users/:userId` is Superadmin-only and atomically updates profile,
credentials, status, optional dynamic platform roles and explicitly changed
Store memberships. Existing bootstrap role assignments remain unchanged.
`POST /users/:userId/first-store-owner` is an explicit Superadmin-only operation
requiring the edit digest and exact Store-name confirmation. Serializable
transactions, shared tenant mutation locks and owner checks prevent competing
first-owner assignments and final-owner account disabling. Store roles are
validated against their tenant; existing Store permission ceilings still apply.
Credential/status edits increment credentialsVersion, revoke refresh sessions,
consume reset tokens and end actor impersonations. Audit metadata excludes
passwords and reset/session secrets. See `USERS-1-IMPLEMENTATION-REPORT.md`.

### MAIL-1 — SMTP and password recovery

A shared NestJS MailModule stores versioned SMTP settings under platform.mail in
platform_settings. AES-256-GCM encrypts credentials and pending mail payloads with
an independent API-only key/version and optional previous keys. SMTP transport
pins public DNS addresses, requires verified TLS/STARTTLS, disables file/URL access
and protocol logging, and bounds connection time. Read/update/test routes require
protected Superadmin authority independently of Store RBAC.

PostgreSQL outbox leases/SKIP LOCKED claims support bounded background retries
across API instances. Unknown and real addresses enqueue identical encrypted
recovery work; the worker resolves ACTIVE users. Reset tokens are hashed, single-use
and expire 15 minutes from request. Links use HTTPS fragments under the configured
trusted web origin. Keyed database rate buckets bound requests. Reset serializes
on the user row and atomically changes the Argon2id password hash, consumes links,
increments credentials_version, revokes refresh sessions/impersonations, audits,
and queues confirmation. JWT/session versions prevent old credentials from being
reused, including racing login/refresh operations. Legacy missing JWT version is
treated as zero only while the user's version is zero.

See docs/MAIL-1-IMPLEMENTATION-REPORT.md for deployment and limits.

### Store-only account maintenance (2026-10-17)

The explicit `account:store-only` maintenance CLI removes a selected existing
Store Owner's platform assignments while retaining merchant membership/RBAC.
It requires a separate ACTIVE protected Superadmin, a read-only reviewed plan,
exact target/Store UUIDs, hash confirmation and private before-manifest. Apply
rechecks state under short authorization-table locks, revokes refresh sessions,
ends the target's impersonations and audits the transaction. Issued access JWTs
retain their existing lifetime; current server-side authorization denies revoked
platform permissions. Normal protected Superadmin role-management APIs remain
unchanged. This is an operator-run exception, never a startup migration or Store
role capability. See `docs/STORE-ONLY-ACCOUNT-RUNBOOK.md`.

### Platform catalog transfer tool (2026-10-17)

An explicit maintenance CLI can move the platform catalog to one reviewed ACTIVE
Store. It defaults to a database-read-only preview and requires the exact Store
ID, plan hash, private backup artifact and validated platform operator for apply.
It preserves product/category IDs, copies stored images into Store paths, refuses
stale or mixed-ownership plans, and atomically commits ownership/cache versions
with an audit inverse manifest. Customer history and sensitive assets retain
their ownership. No schema migration or automatic startup transfer is introduced.
See `docs/PLATFORM-CATALOG-TRANSFER-RUNBOOK.md` for production steps and limits.

### PAYG-1 — Durable postpaid metering

Plan billing mode distinguishes existing CREDIT_LIMITED plans from POSTPAID_PAYG.
Admission records the trusted channel and billing-cycle snapshot before provider
execution. Common result finalization commits one unique-run financial usage row
in the same transaction as the usable result. Financial rows have no dependency
on temporary images, looks or runs and survive their deletion. Tenant-scoped
subscription locking serializes assignment, cycle creation and metering; composite
foreign keys prevent cross-Store cycle attribution. UTC calendar anniversaries
clamp short months without moving later anniversaries. Versioned rates preserve
cycle terms even after inactive months. Historical import uses server evidence,
excludes matching credit deductions and deduplicates runs/events. No merchant
checkout gateway is reused for SelfX subscription collection.

### PAYMENTS-1C — Platform testing boundary

`/api/v1/admin/payment-gateways/PHONEPE/testing` exposes safe workspace metadata;
`PUT /connection` replaces encrypted UAT setup; `POST /tests` creates/replays a
fixed INR 1.00 probe; `GET /tests/:testId` reads its QR and `POST .../check` checks
provider status. Platform INTEGRATIONS_VIEW permits metadata/history, while
INTEGRATIONS_MANAGE is required for credentials, QR access and status checks.
Store integration permissions do not grant access; Store impersonation blocks it.
Test configuration can be prepared while Store gateway availability is disabled.

Credentials bind scope PLATFORM_TEST and retain encrypted per-test snapshots.
Reuse the existing PhonePe adapter, transport, encryption/key rotation, callback
origin validation and reconciliation timer. Platform probes have distinct durable
records, PT-prefixed transaction IDs and a dedicated signed callback route at
`/api/v1/payments/phonepe/platform-tests/:testId/callback`. Acknowledge HTTP 200
after deduplicated event persistence; verify status separately. No raw callbacks,
credential values or request signatures enter read APIs or logs. Unknown results
and contradictory evidence retain checks after restart. Restrict one unresolved
probe per credential version, use idempotent actor/key replay and cap new tests at
100 per rolling day. Global UAT execution and HTTPS callback gates still apply;
production is rejected. Platform tests cannot invoke commerce allocation or act
as Store credential fallback. Endpoints remain outside the Public API.

### PAYMENTS-1B — Durable execution and recovery

Kiosk routes under `.../shopping/orders/:orderId/payments` create/replay an attempt
(POST with idempotencyKey), read it (GET /:attemptId), and request a status check
(POST /:attemptId/check). They validate the current authenticated device, tenant,
active session and source cart server-side. Staff routes POST
`.../shopping/orders/:orderId/payments/:attemptId/check` and `.../recover-stock`
require scoped stores.update/platform equivalent and actual-actor auditing.
No staff Mark paid endpoint exists. Session/device loss never stops reconciliation.

Only selected/enabled PHONEPE connections with environment UAT and explicit
dqrAccessConfirmed can start, and only with SELFX_PHONEPE_UAT_ENABLED=true plus
HTTPS SELFX_PAYMENT_CALLBACK_BASE_URL. Configuration confirmation resets on every
credential replacement. PRODUCTION and UNCONFIRMED remain blocked; run UAT only
in staging or a dedicated test Store because stock allocation exercises its stock.
The transport uses fixed UAT endpoints, eight-second timeout, no redirects and
64-KiB response limit. Provider credentials/signatures/payloads are never logged.

Commit attempt/credential snapshot before network execution. A repeated order/key
returns the same attempt; at most one unresolved attempt exists per order and
ten total attempts are accepted. A request timeout/unknown status stays unresolved;
do not resend QR initialization on replay. Attempts snapshot encrypted credentials,
merchant/environment/Store reference and connection ID so later config changes
cannot redirect a payment. Key versions and a server-only previous-key map support
pending attempts during planned key rotation. This is not an automatic re-encryption
workflow; retain historical keys while snapshots need verification.

PhonePe POST `/api/v1/payments/phonepe/:attemptId/callback` verifies the signature
and merchant/transaction/amount using the attempt snapshot, stores a deduplicated
safe event, schedules verification and returns HTTP 200 promptly. No raw payload,
payer identity or UTR is retained. Notifications alone cannot mark paid. A bounded
15-second reconciliation timer uses persisted nextCheckAt/30-second leases,
20-item batches, four concurrent checks and backoff capped at one hour. Checks
continue after restart. PAYMENT_RECONCILIATION_ENABLED=false disables the timer,
not staff checks/callback ingestion. Unknown status, NOT_FOUND or unavailable
evidence does not prove a failed payment. Unresolved cases require provider
investigation; they are not automatically discarded after a fixed retry count.

Only a matched server-side PAYMENT_SUCCESS/COMPLETED response sets success.
Success wins over older failures. Conflicting signed success/failed status stays
unresolved and blocks retries. Product row locks serialize allocation against
checkout/staff edits. Deduct all items once or none, respecting other live holds;
increment stock-setting versions to invalidate stale staff counts. Reservation
queries include PAYMENT_PENDING until the original deadline. Orders with a live
attempt do not take the unpaid-only expiry/cancel path, and their cart cannot be
checked out again while confirmation remains pending. Safe paid-cart cleanup
increments its revision; old late payments must not clear a newer active order.

Order statuses add PAYMENT_PENDING, PAID, PAID_REVIEW. paidAt and
stockAllocatedAt are independent; paid review reasons distinguish unavailable
stock, duplicate payment, or both. Recovery can allocate replenished stock without
removing a duplicate-payment flag. Read APIs expose only allowlisted attempt
summaries; QR payloads are device/session-only and hidden after their deadline or
terminal order status. Per-process bounded request limits cover start/read/check
and callbacks; distributed edge controls remain deployment hardening.

### PAYMENTS-1A — Shared gateway configuration and PhonePe protocol

The existing NestJS backend owns gateway policy and tenant configuration.
`GET/PUT /api/v1/admin/payment-gateways[/:provider]` uses centralized platform
INTEGRATIONS_VIEW/INTEGRATIONS_MANAGE permissions. Store routes are
`GET /api/v1/admin/stores/:storeId/payments`, `PUT .../connections/phonepe`
and `PUT .../selection`, using integrations.view/integrations.manage or explicit
platform equivalents. Impersonation cannot mutate credentials, selection or
platform policy. Read responses contain configuration metadata only.

Require optimistic expectedVersion on every mutation. Store row locks serialize
configuration/selection changes; policy locking serializes first creation and
updates. Selection has a same-tenant connection FK. Credentials are AES-256-GCM
encrypted with dedicated API-only SELFX_PAYMENT_ENCRYPTION_KEY and key version;
encrypted contents bind organizationId/provider for future decrypt validation.
Never return the Salt Key, ciphertext or provider credentials; audit actor,
provider, action and environment only. No plaintext fallback or browser storage.
Replacing configuration requires the full credentials again.

PhonePe's current documented in-store DQR API accepts checksum credentials,
unlike its client-ID-based online checkout. Isolate request signing, QR parsing,
status normalization and callback signature verification behind the server-side
payment adapter boundary. Check merchant, transaction and exact amount. Unknown
or contradictory provider statuses remain UNKNOWN. UAT requests are prepared
only for confirmed UAT configuration, with fixed provider endpoints and HTTPS
callbacks; unconfirmed and production request construction is blocked. This
stage does not wire the adapter to HTTP execution, webhook routes or checkout.
All public commerce paymentAvailable flags remain false. No account or API
entitlement is considered verified from possession of credential field names.

Before real payments, add durable attempts/events and retry/reconciliation jobs,
verify the merchant/environment, snapshot the connection per attempt, confirm
provider status before stock allocation and replace the unpaid-only expiry model.
Late success may recover available stock or require staff resolution, and must
never be classified as unpaid expiry. Preserve success against older failures.

### SHOPPING-2 — Checkout contracts and reservation consistency

The existing NestJS backend owns commerce logic. Native products and
`ORGANIZATION_AS_STORE` tenants only; Store-assigned devices use scope
`ORGANIZATION`, their current database assignment and an active matching Try-On
session. Device JWTs/client Store IDs never supply trusted merchant context.

- `/api/v1/kiosk/try-on/sessions/:sessionId/shopping/cart`: GET quote, PUT full
  replacement using `expectedVersion` and unique variant IDs with whole quantities.
  Up to 100 distinct variants; quantities 1–1,000,000 subject to available stock.
- `POST .../shopping/checkout`: `expectedVersion`, `quoteFingerprint` from the
  current GET/PUT response and an 8–100-character `idempotencyKey`. Reprice/review
  when `SHOPPING_QUOTE_CHANGED`; never silently charge an unreviewed total.
- `GET .../shopping/orders/:orderId` and POST `.../:orderId/cancel` are scoped to
  the same active device, current Store and session/cart. All payment flags are false.
- `/api/v1/admin/stores/:storeId/shopping/tax` GET/PUT uses mode
  OFF/INCLUSIVE/EXCLUSIVE, integer `rateBasisPoints` (100 = 1%) and optimistic version.
- `/api/v1/admin/stores/:storeId/shopping/orders` supports bounded page/pageSize,
  reference search and allowlisted status filters; detail and reasoned cancellation
  use `/orders/:orderId` and `/orders/:orderId/cancel`. Existing centralized
  `stores.view`/`stores.update` and platform equivalents apply with impersonation scope.

Checkout serializes session mutations, takes a shared Store lock against tax
configuration edits and locks product rows in deterministic ID order. Staff stock
edits use the same product lock. Live reservations are immutable order lines on
AWAITING_PAYMENT orders with `expiresAt > now`; they never decrement physical
on-hand counts. Available = on-hand minus these live holds. Quote/cart reads may
change before checkout; checkout is the final atomic stock check.

Reservations last five minutes from order creation. A 15-second bounded sweep
marks unpaid orders EXPIRED, with an actorless system audit. Availability and API
status recognize the exact deadline even when the sweep is delayed. Completed or
expired customer carts are cleaned up; orders and their non-image snapshots remain.
Kiosk reset does not extend a hold and does not expose it to the next session.

Repeated identical checkout keys return the original order. Keys are scoped to
device and checkout, hash a request fingerprint and expire after 24 hours. Pending
orders block another checkout or cart edit until cancellation/expiry. SQL also
enforces at most one pending order per cart. Cancel/expire transitions are
conditional and audited atomically. Product deletion with cart/order references
fails with a stable conflict; staff deactivate instead.

Tax rates are 0–100%, up to two decimal percentage places, stored as basis points.
Product overrides are on `product_stock_settings.tax_rate_basis_points`. Compute
per-line rounded integer cents using BigInt half-up rounding. Included tax extracts
the rounded net amount from the entered extended price; added tax rounds tax on
the extended net price. Sum line totals; reject mixed currencies and totals above
2,000,000,000 cents. All lines use the Store tax mode. Compound taxes, jurisdiction
rules, shipping, discounts and invoice compliance are not implemented here.

Cart writes and checkout have bounded per-process device rate limits (120 and
30/minute); shared edge enforcement can follow operational scaling. No payment
webhook/provider changes are part of SHOPPING-2. Payment integration must first
replace the simple unpaid expiry model with explicit pending-payment/reconciliation
handling; it must not blindly cancel a payment awaiting provider confirmation.

### SHOPPING-1 — Store stock API and consistency

Native Store products use `product_stock_settings` and `product_variants` behind
the existing NestJS backend. Store means `organizations.id` internally; no kiosk
or legacy location owns separate stock. Composite foreign keys enforce matching
Store/product context. Imported products (including archived mappings) are rejected.

- `GET /api/v1/admin/stores/:storeId/products/:productId/stock` reads setup,
  bounded options, absolute quantities and resolved prices; version 0 means unconfigured.
- `PUT` on that route replaces active options/quantities using `expectedVersion`,
  `optionMode`, `pricingMode`, 1–100 variants and a staff adjustment reason.
- Existing centralized `stores.view` / `stores.update` permissions and their
  platform equivalents apply, including the Store permission ceiling and impersonation scope.
- Serialize writes with a tenant-scoped product row lock. A stale version returns
  `PRODUCT_STOCK_VERSION_CONFLICT` (409); it must never silently overwrite stock.
  Absolute writes plus version checking make retries unable to double-add stock.
- Persist changes and actor-attributed before/after audit metadata atomically.
  Archive removed options and reuse their identity when the same option returns.
- CONSTANT ignores no hidden override: saving it requires null overrides and clears
  prior overrides. VARIANT inherits the base product price for blank overrides.
  Set a product currency before supplying monetary overrides. Cents are integers.
- `GET /api/v1/kiosk/catalog/products/:productId/stock` reads live stock for the
  authenticated active device's current active Store and native eligible product.
  Platform defaults cannot acquire Store stock through catalog fallback.
- Stock is not a Try-On filter and is not added to cached catalog snapshots.

The approved future kiosk checkout expands the historical no-checkout boundary,
but SHOPPING-1 does not enable checkout, payments or reservations. External commerce
ownership and one-way sync remain unchanged. See PRD SHOPPING-1 for scope.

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

SelfX Virtual Try-On
Technical Requirements & System Design
Version: 1.0  
Status: APPROVED BASELINE  
Document: `02-TECHNICAL-REQUIREMENTS.md`

---

## Store Onboarding Policy Update - 2026-09-17

This addendum supersedes pending-activation requirements for current Store
creation paths, not the legacy organization-application APIs.
`POST /api/v1/admin/stores/onboard` requires STORES_CREATE and PRICING_MANAGE.
It validates Store profile, selected plan and new owner credentials; normalizes
owner email, hashes passwords with the shared Argon2id PasswordService, and
creates ACTIVE Store, ACTIVE owner membership, RBAC, subscription, credits and
credential-free actor-attributed audit metadata in one database transaction.
Inactive/unavailable plans and existing owner emails fail without partial rows.
No password/hash is returned. Existing users require controlled membership linking.

Self-service signup used by Shopify already creates an ACTIVE Store with the
default Starter plan. Keep Shopify ownership/link approval security separate
from tenant activation. Suspended Stores remain blocked; no install auto-resume.

## STORE-1 Technical Addendum

**Status:** UPDATED

STORE-1 standardizes the product tenant hierarchy for new admin and kiosk work:

```text
SelfX Platform
→ Store
→ Kiosks
```

Implementation compatibility:

- The existing `organizations` table remains the internal tenant table for this
  slice because it is already connected to memberships, audit logs, onboarding
  state and kiosk assignments.
- The STORE-1 API exposes those internal tenant rows as product Stores and may
  include internal diagnostics such as `ORGANIZATION_AS_STORE` only where useful
  for operators/developers.
- The legacy child `stores` table remains available for historical/location
  data but must not drive new STORE-1 Store dashboard, Store CRUD or Store
  kiosk management flows.
- Store-owned kiosks use internal `KioskAssignmentScope.ORGANIZATION` with
  `organizationId` equal to the product Store id and `storeId = null`.
- Kiosk runtime configuration remains device-owned and reuses the KIOSK-6A/
  KIOSK-6B configuration services. Store routes must validate nested kiosk
  ownership before configuration read/update or asset upload intent creation.
- Store activation/deactivation maps to the existing tenant status model.
  Inactive Stores cannot receive new kiosk assignments.

No API Gateway, billing, catalog, public API commercialization, new RBAC model
or kiosk app build is introduced by STORE-1.

---

## RBAC-1 Technical Addendum

**Status:** UPDATED

RBAC-1 introduces the production Store RBAC foundation on top of the STORE-1
tenant compatibility layer.

- `OrganizationMembership` remains the canonical Store membership relation for
  product Stores represented by internal `organizations` rows.
- The database adds a global `permissions` registry, Store-scoped
  `store_roles`, `store_role_permissions` and `store_membership_roles`.
- Composite foreign keys on Store membership-role assignment must enforce that
  the membership and role belong to the same Store/tenant.
- Store permissions are machine-stable string codes owned by the backend
  registry. Controllers and services must authorize from stored roles and
  permissions, not from client-supplied role names.
- Platform authorization remains separate in `platform_role_assignments`.
  `SELFX_SUPER_ADMIN` is immutable full platform authority; `SELFX_ADMIN`
  may administer permitted Platform operations without becoming a Store member.
- RBAC-1 seeds system Store roles for existing Stores and backfills current
  tenant memberships to compatible system roles.
- Existing-user Store membership assignment is supported. Email invitation
  delivery remains deferred until a dedicated invitation workflow is approved.
- RBAC permission checks are database-authoritative. Staff access JWTs identify
  the user/session only and must not contain trusted Store permission snapshots.
  Role, permission, membership, user and Store status changes must affect the
  next protected request without shortening token TTL as the revocation model.
- Store-scoped API routes must canonicalize the Store from the route/resource
  relationship and reject client-supplied Store IDs that do not match the
  membership and role being mutated.
- Permission registry synchronization is additive and idempotent. Missing
  built-in permission codes may be created with upsert-style logic across API
  replicas, but removing a code from source must not automatically delete
  historical database permission rows.
- Global Kiosk fleet management remains platform-authorized. Store-scoped
  kiosk configuration may be allowed only after validating the kiosk belongs to
  the requested Store and the actor has the current Store permission.

## RBAC-2 Technical Addendum

**Status:** UPDATED

RBAC-2 keeps the RBAC-1 Store tables and adds global/hierarchical
authorization without moving provider, kiosk or customer flows:

- `permissions` is the single backend-owned catalog for Platform and Store
  permission definitions. Each row carries `applicability`:
  `PLATFORM_ONLY`, `STORE` or `BOTH`.
- Configurable Platform roles are persisted in `platform_roles`,
  `platform_role_permissions` and `platform_user_roles`. The existing
  `platform_role_assignments` bootstrap table remains the protected
  Superadmin/source-of-truth path for global access-control mutation.
- Store permission ceilings are persisted in `store_permission_grants` against
  the Store tenant row (`organizations.id` in STORE-1 compatibility mode).
- Store role permission writes must reject permissions that are not
  Store-applicable or not granted to the Store.
- Effective Store permissions are role permissions intersected with current
  Store grants.
- Permission registry, Platform role/user and Store grant management APIs live
  under `/api/v1/admin/access/*` and are platform-permission controlled.
- Flutter kiosk/customer request and response contracts are unchanged by
  RBAC-2.

Protected route coverage:

| Area | Backend routes/actions | Classification |
| --- | --- | --- |
| Platform access registry | `/api/v1/admin/access/permissions` | Permission controlled: `PERMISSIONS_VIEW` |
| Platform roles/users/grants | `/api/v1/admin/access/roles`, `/users`, `/stores/:storeId/permission-grants` | Platform-Superadmin-only for mutation, `PERMISSIONS_MANAGE` for read |
| Store dashboard and Store CRUD | `/api/v1/admin/stores*` | Permission controlled by Platform permission or Store permission |
| Store users/roles | `/api/v1/admin/stores/:storeId/users*`, `/roles*` | Permission controlled, Store-scoped |
| Kiosk fleet/configuration | Admin kiosk and Store kiosk configuration routes | Permission controlled, platform/store boundary checked |
| Auth/session/health | Login, refresh, logout, health | Authenticated or unauthenticated utility; not RBAC mutation |

---

1. Purpose
   This document defines the approved technical architecture for the SelfX Virtual Try-On platform.
   `01-PRD.md` defines what the product must do.
   This document defines how the platform should be built technically.
   `03-USER-JOURNEYS.md` will define end-to-end actor flows.
   `04-UI-UX-FLOW.md` will define screens, navigation, states, and interaction behavior.
   `05-DATABASE-SCHEMA.md` will define tables, fields, relationships, keys, indexes, and detailed retention structures.
   `06-IMPLEMENTATION-PLAN.md` will define implementation order, phases, tests, and release gates.
   This document intentionally avoids duplicating detailed database schemas, UI specifications, and implementation task lists.

---

2. Core Architecture
   SelfX must use one central backend for all client channels.
   Architecture:
   Client → SelfX API → SelfX business services → queue/worker → AI provider layer
   Clients include:
   Web application
   SelfX kiosk
   Flutter mobile application
   Shopify integration
   WooCommerce integration
   Public API clients
   Future partner integrations
   Clients must never call FASHN, Google Virtual Try-On, or any future AI provider directly using provider credentials.
   Core business logic must remain centralized in SelfX rather than being duplicated separately for kiosk, mobile, Shopify, WooCommerce, or Public API.

---

3. Architecture Style
   The backend must begin as a modular monolith with independently scalable background workers.
   Initial backend domains may include:
   Authentication
   Users and customer identities
   Organizations
   Memberships and roles
   Stores
   Products and garments
   Kiosks
   Try-On
   AI providers
   Usage and subscriptions
   Integrations
   Analytics
   Audit and platform administration
   Microservices must not be introduced without a demonstrated scaling, ownership, or reliability need.
   The design must preserve clean module boundaries so a domain can be extracted later if justified.

---

4. Approved Technology Stack
   Web
   Next.js
   React
   TypeScript
   App Router
   shadcn/ui as the primary web component system
   Tailwind CSS
   Mantine or another UI toolkit only by explicit user request
   Additional libraries may be added when necessary for charts, tables, image editing, camera handling, animation, accessibility, or another justified requirement.
   Do not introduce multiple competing design systems without a clear reason.
   Backend
   NestJS
   TypeScript
   Fastify
   Database
   PostgreSQL
   ORM and migrations
   Prisma ORM
   Prisma Migrate
   Background jobs
   BullMQ
   Queue/cache infrastructure
   Managed Redis
   Object storage
   S3-compatible storage abstraction
   Cloudflare R2 initially
   Runtime and repository tooling
   Node.js 24 LTS
   npm
   npm workspaces
   Turborepo
   Kiosk and mobile
   Flutter
   Separate kiosk and customer mobile applications

---

5. Repository Strategy
   SelfX should use one product monorepo initially.
   Recommended high-level structure:
   `frontend/web` — Next.js web application
   `backend/api` — NestJS API
   `backend/worker` — background worker
   `packages/ui` — shared SelfX web design system
   `packages/api-client` — generated or shared API client tooling
   `packages/shared` — safe cross-application constants/types
   `packages/config` — shared engineering configuration
   `kiosk` — Flutter kiosk app
   `mobile` — Flutter customer app
   `integrations/shopify` — Shopify integration
   `integrations/woocommerce` — WooCommerce plugin
   `docs` — project documentation
   Flutter and WooCommerce use their own native package ecosystems even though they remain in the same product repository.
   npm workspace production builds must respect the Turborepo dependency graph.
   The canonical production web build command is `npm run build:web`, which runs
   `turbo run build --filter=@selfx/web...` from the repository root so
   internal dependencies such as `@selfx/shared` compile to `dist` before
   `@selfx/web` runs `next build`. `@selfx/ui` remains in the workspace graph
   without requiring a source-export packaging rewrite.

---

6. Deployable Services
   SelfX should initially have three primary independently deployable services:
   Web
   The Next.js application serves:
   SelfX Super Admin
   SelfX Support
   Organization dashboard
   Store dashboard
   Customer account
   QR continuation and related web flows
   API
   The NestJS API serves:
   authentication
   authorization
   organizations
   stores
   memberships
   products
   kiosks
   customer workflows
   Try-On creation/status
   usage
   integrations
   platform administration
   Worker
   The worker handles asynchronous work such as:
   AI Try-On processing
   provider retries
   provider reconciliation
   image cleanup
   retention jobs
   webhook delivery
   integration synchronization
   maintenance and usage aggregation
   API and worker services must scale independently.

---

7. UI/UX Architecture
   SelfX must maintain a uniform product experience.
   The default web design system is:
   shadcn/ui + centralized SelfX semantic tokens/components in `@selfx/ui`
   Tailwind CSS remains secondary styling infrastructure for simple layout utilities, existing compatibility and occasional app-specific spacing.
   Mantine is not the default for new SelfX web work and may be used only by explicit user request.
   A shared `@selfx/ui` package should hold reusable web UI primitives and SelfX components.
   Frontend web applications must import shared components and public consumer
   types from the public `@selfx/ui` package API. They must not depend on
   private `@selfx/ui/selfx/*` source-tree paths.
   The design system should standardize:
   typography
   spacing
   color tokens
   radius
   form behavior
   button hierarchy
   loading states
   empty states
   error states
   permission states
   table behavior
   status semantics
   Flutter cannot reuse React components directly, but kiosk/mobile must follow the same design language and interaction semantics.
   Merchant-embedded Shopify/WooCommerce experiences may adapt to merchant branding while preserving the core SelfX Try-On UX.
   White-label support should map through centralized SelfX semantic tokens rather than scattered hard-coded styling.
   Common web UI such as navigation, sidebars, headers, user information, controls, forms, cards, statistics, badges, alerts, loaders, menus, drawers, modals, tabs, tooltips and responsive admin layouts should be Shadcn-first. Custom Try-On/image/camera experiences remain SelfX-specific components built on the approved design-system boundary.

   Phase 4 page and layout standards:
   SelfX web pages must compose a uniform layout hierarchy:
   shadcn/ui → SelfX semantic tokens → SelfX layout primitives → approved page templates → business pages.
   Reusable layout primitives live in `@selfx/ui` and include:
   `PageContainer`, `PageHeader`, `PageSection`, `SectionHeader`, `StatGrid`, `FilterBar`, `FormPageContainer`, `FormSection` and `FormActions`.
   Approved page width modes:
   `wide` for dashboard, list and broad admin workspace pages;
   `medium` for detail and settings pages;
   `form` for create/edit forms.
   Approximate spacing conventions:
   desktop page padding 24–32px, major section gap 24px, card/grid gap 16–20px, card padding 20–24px;
   tablet page padding 20–24px and major section gap 20px;
   mobile page padding, major section gap and card padding around 16px.
   Card standards include `StatCard`, `SectionCard`, `SummaryCard`, `ActionCard` and `TableContainer`.
   Default cards use centralized surface, radius, border, typography and low/no shadow. All web card layouts share the `@selfx/ui` card motion tokens: 1% hover growth, 1px lift and a 300ms smooth entry/exit transition covering transform, scale, translate and shadow. Apply growth/lift only for fine hover pointers without reduced-motion preferences; disabled choices remain static.
   Future list pages should use `FilterBar` and `TableContainer` with bounded pagination/footer regions.
   Future pages must avoid arbitrary per-page spacing systems, nested cards for page structure and generic fixed-height cards.

---

8. Database and Multi-Tenancy
   PostgreSQL is the authoritative business database.
   SelfX must use:
   Shared PostgreSQL database + shared schema + organization-scoped rows
   Do not create a separate database/schema for each normal organization.
   Tenant-owned records must carry appropriate organization ownership, and store-scoped records must also carry store relationships where necessary.
   Authorization must be enforced server-side.
   The frontend must never be treated as the security boundary for organization or store isolation.
   Potential PostgreSQL Row-Level Security may later be evaluated as defense-in-depth, but application authorization remains mandatory.

---

9. Database Migration Tracking
   All database schema changes must be tracked through Prisma migrations.
   The repository must preserve:
   `schema.prisma`
   complete migration history
   migration order
   migration status through deployment logs/checks
   Development may use the approved development migration workflow.
   Staging and production must use controlled deployment migrations such as `prisma migrate deploy`.
   Applied production migrations must not be silently rewritten.
   Normal production schema changes must not be made manually.
   If an emergency manual repair is ever required, it must be reconciled back into migration history.
   Potentially destructive changes should use staged migration patterns such as:
   Expand → deploy compatible code → backfill/migrate → switch usage → remove obsolete structure later
   Migration validation must be part of CI/CD.

---

10. API Architecture
    SelfX uses REST + JSON as the primary API style.
    APIs must be versioned from the beginning, starting with a structure such as:
    `/api/v1/...`
    First-party application APIs and Public API capabilities must remain logically separated even when they share the same business services.
    Use resource-oriented endpoints such as:
    `GET /products`
    `POST /try-ons`
    `GET /try-ons/{id}`
    `PATCH /stores/{id}`
    Avoid action-style naming such as `/getAllProducts`.
    Public identifiers should be globally unique and non-sequential. Exact identifier format will be finalized in the database schema.
    SelfX primary business identifiers use UUIDv7 stored as PostgreSQL native `uuid` values.
    UUIDv7 IDs are generated by the SelfX application layer unless a later approved implementation decision explicitly selects a database-side mechanism.
    External provider/platform identifiers remain separate from SelfX primary IDs.
    Security-sensitive tokens are high-entropy secrets, not UUIDs.

    API process health uses two stable unversioned operational endpoints.
    `/health` is liveness: it indicates that the SelfX API process/application
    is alive and must remain lightweight and independent of PostgreSQL or
    provider checks. `/ready` is readiness: it indicates that the API can
    currently serve core SelfX operations. The current readiness dependency is
    PostgreSQL connectivity, verified with a minimal database probe. PostgreSQL
    readiness failure returns HTTP 503 with a sanitized response and must not
    expose connection strings, credentials, raw Prisma errors or stack traces.
    FASHN and other external providers are intentionally excluded from core API
    readiness because authentication, organizations, stores and administration
    can still operate during provider degradation. Provider health belongs to
    separate diagnostics/provider-health semantics. Future dependencies should
    affect `/ready` only when their failure makes the overall API unable to
    serve core traffic.

    Deployed API web services on Railway must listen on Railway's injected
    `PORT` environment variable and bind to `0.0.0.0`. `API_PORT` remains a
    SelfX local-development override/fallback, followed by the local default
    `3001`. Ignoring Railway `PORT` can cause Railway deployment healthchecks
    on `/health` to fail even when the NestJS application starts internally.

---

11. API Contracts and Documentation
    Every external API boundary must use explicit request and response DTOs.
    Prisma models are not API contracts and must not be returned blindly.
    All external input must be validated.
    SelfX must generate and maintain an OpenAPI specification and Swagger documentation.
    OpenAPI should document:
    endpoint purpose
    authentication method
    required permission/scope
    request structure
    response structure
    important status codes
    stable machine-readable error codes
    OpenAPI should also be used as the contract source for generated clients where useful, including TypeScript and future Dart clients.
    API changes must follow backward-compatibility discipline.
    Breaking changes require either a new version or a deliberate migration strategy.

---

12. API Scalability Standards
    All potentially unbounded collection endpoints must use bounded pagination.
    Default SelfX pagination policy:
    default page size: 25
    standard maximum page size: 100
    clients may never request unlimited results
    each endpoint must enforce a server-side maximum
    cursor pagination is preferred for high-volume or frequently changing datasets
    page/offset pagination may be used for small stable admin datasets when justified
    endpoint-specific lower or higher bounded maximums are allowed only when explicitly documented
    sorting must be deterministic
    cursor pagination must include a unique tie-breaker such as `id`
    Filtering, searching, and sorting must be explicitly allowlisted rather than translated into unrestricted database queries.
    Preferred default cursor response shape:
    `{ "data": [], "pagination": { "nextCursor": null, "hasMore": false } }`
    This envelope is the default convention and does not override intentionally documented endpoint-specific contracts.
    API errors should use a consistent envelope with stable error codes and request IDs.
    Current API implementation uses shared UUID path-parameter validation for resource IDs. Malformed UUID path params return a stable 400-style API error before reaching Prisma.
    Current API implementation maps known Prisma errors through a centralized safe exception filter. Public responses must not expose raw Prisma internals, SQL, connection strings, or stack traces.
    Every request should receive a correlation/request ID.
    Retry-sensitive mutations such as Try-On creation, usage events, webhook handling, and billing events must support idempotent processing.
    Idempotency baseline:
    clients send `Idempotency-Key` where required
    the key is scoped to the authenticated actor/credential plus operation
    the server stores a request fingerprint
    same key + same fingerprint returns or replays the original logical result
    same key + different fingerprint returns a stable machine-readable idempotency conflict
    idempotency records have bounded retention
    exact retention TTL may vary by operation and must not be assumed universal
    idempotency is required where retries could duplicate expensive or billable work
    Important examples include Public API Try-On creation, kiosk retry-sensitive Try-On creation, usage events, billing-provider events, and inbound/outbound webhook processing where applicable.
    Long-running AI generation must never keep a normal HTTP request open while waiting for inference.

---

13. Authentication Domains
    SelfX has separate authentication domains:
    Customers
    Staff and organization administrators
    SelfX support/platform administrators
    Kiosk devices
    Public API clients
    External platform integrations
    These identities must not all use the same credential mechanism.

---

14. Staff and Admin Authentication
    Staff/admin authentication should initially support email + password.
    Passwords must be hashed using Argon2id.
    The architecture must support MFA, especially for privileged SelfX and organization administrators.
    User sessions should use:
    short-lived JWT access credentials
    rotating and revocable server-side refresh sessions
    The system must support:
    logout
    logout all sessions
    session revocation
    staff suspension
    password-change invalidation
    security response
    Staff/admin access and refresh both validate the database session, including revocation and the configurable human-session expiry policy. See HUMAN-SESSION-POLICY.md.
    For web applications, secure HttpOnly cookies should be preferred over long-lived authentication credentials stored in localStorage.
    Native applications must use platform-secure storage.

    Production browser requests from `@selfx/web` should use same-origin
    `/api/v1/*` URLs. The Next.js web server rewrites those requests to the
    SelfX API through a server-only `SELFX_API_UPSTREAM_URL`; this variable must
    not use a `NEXT_PUBLIC_` prefix or be exposed to browser JavaScript. Browser
    code should use relative API paths in production when no explicit
    development API URL is configured. Local development may still use
    `NEXT_PUBLIC_API_URL=http://localhost:3001` or the legacy
    `NEXT_PUBLIC_SELFX_API_BASE_URL` to call a local API directly.
    Client-side Next.js code must read `NEXT_PUBLIC_*` variables through direct,
    statically analyzable `process.env.NEXT_PUBLIC_API_URL` and
    `process.env.NEXT_PUBLIC_SELFX_API_BASE_URL` property references. Browser
    API-base resolution must not depend on passing an indirect `process.env`
    object through helpers, because that can prevent correct Next.js client
    environment replacement. Production must never silently fall back to
    `http://localhost:3001`; absent production public API variables mean
    same-origin relative `/api/v1/*` requests.

    The same-origin web proxy preserves `/api/v1/auth/*` browser-facing paths
    so the existing refresh cookie path remains valid. Refresh tokens remain
    HttpOnly, Secure in production, and unavailable to JavaScript; access
    tokens remain in React memory. `SessionProvider` must continue attempting
    refresh on mount so F5 reload, direct URL open and new tabs can restore a
    valid session. Same-origin proxying restores first-party cookie semantics
    for the web app; it must not weaken backend CORS, wildcard origins, remove
    origin/CSRF checks or store tokens in localStorage/sessionStorage.

    AUTH-PERSISTENCE-FIX-1 centralizes protected web requests through the shared
    browser API client. For a protected request, the client sends the current
    in-memory access token; on the canonical access-token 401 it calls the
    existing `SessionProvider` single-flight refresh, obtains the newly issued
    access token, retries the original request exactly once and returns the
    retried response. Login, refresh and logout endpoints must not recursively
    trigger refresh. Transient refresh failures should preserve current local
    session state and surface a recoverable refresh/network error; terminal
    refresh failures clear the session through the existing unauthenticated
    login flow.

    This web proxy is not a general API Gateway. Tenant authorization,
    platform authorization and business logic remain in the SelfX API. Kiosk,
    mobile, Shopify, WooCommerce and future Public API clients remain able to
    call SelfX API directly through their approved client paths.

    Production initialization of the first SelfX platform super administrator
    must use a dedicated manual operator command, not a public HTTP endpoint,
    hidden UI route, direct SQL insert, demo account or automatic startup seed.
    Local development users are not production users, and development bootstrap
    scripts must continue refusing `NODE_ENV=production`.

    The production bootstrap command must run only with `NODE_ENV=production`,
    `SELFX_PRODUCTION_BOOTSTRAP_ENABLED=true` and
    `SELFX_PRODUCTION_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPER_ADMIN`. It uses
    dedicated input variables for email, password and optional display name,
    normalizes email through the standard auth normalization path, hashes the
    password through the existing Argon2id `PasswordService`, and must never log
    or persist plaintext passwords.

    The command is valid only for an empty production user database. It must
    create the first `User` and active `SELFX_SUPER_ADMIN`
    `PlatformRoleAssignment` atomically under a PostgreSQL transaction-scoped
    advisory lock. A retry is safe only when exactly one active matching user
    already has an active `SELFX_SUPER_ADMIN` assignment; otherwise existing
    users cause refusal without password reset, user mutation or role promotion.
    Operators must remove the temporary production bootstrap variables after
    successful initialization and then use the normal production login flow.

---

15. Customer Authentication
    Basic Try-On may be anonymous.
    Registered customer authentication must support:
    email OTP
    phone OTP
    Google
    Apple
    External providers authenticate identity to SelfX; SelfX then creates/uses its own customer identity and session.
    Customer identity must be separate from login identities.
    One customer may securely link multiple login methods.
    SelfX customer accounts are global across participating retailers, while merchant access remains tenant-isolated.

---

16. Authorization and RBAC
    Authentication answers who the user is.
    Authorization determines what the user may do in the selected organization/store context.
    A user may belong to multiple organizations.
    A user may have access to multiple stores.
    Organization/store authorization should use:
    Predefined role + permissions + organization/store scope
    The backend must validate the active organization context and store scope on every applicable operation.
    Do not trust organization IDs, store IDs, roles, or permissions provided by clients.
    Organization/store roles include:
    ORGANIZATION_OWNER
    ORGANIZATION_ADMIN
    ORGANIZATION_STAFF
    STORE_OWNER
    STORE_MANAGER
    STORE_STAFF
    KIOSK_OPERATOR
    SelfX platform roles are separate from organization memberships.
    Platform roles include the default Superadmin and Admin roles. Store Admin
    and Staff are the two default Store roles. Support Admin is retired; do not
    create or assign it. Superadmin may create custom Platform roles from the
    backend permission registry. Do not model Platform admins as memberships in
    a fake/internal merchant organization.
    Platform authorization and organization/store authorization are separate concerns.
    SelfX platform privileges should use explicit platform permissions rather than scattered unconditional Super Admin bypasses.
    Phase 3 starts with predefined roles, but authorization must still be permission-driven. Role names resolve centrally to permissions plus store scope; controllers and services must not scatter checks such as `role === "ADMIN"`.
    Custom merchant-defined roles are out of scope for the initial RBAC implementation.
    Permissions may evolve incrementally when later product, kiosk, analytics, integration, billing and support domains are implemented. Phase 3 should not attempt to define every future application permission.

    Initial Phase 3 permission baseline:

    ORGANIZATION_OWNER:
    read organization
    update organization
    create, update and archive stores
    view memberships
    invite staff
    update staff
    assign organization and store roles
    change store scopes
    suspend and reactivate staff
    perform organization ownership-level actions
    manage all stores in the organization

    ORGANIZATION_ADMIN:
    read organization
    update normal organization settings
    create, update and archive stores
    view memberships
    invite staff
    update normal staff memberships
    assign non-owner roles
    change store scopes
    suspend and reactivate non-owner staff
    manage all stores in the organization
    must not grant ORGANIZATION_OWNER
    must not remove or demote the final active ORGANIZATION_OWNER
    must not perform ownership-transfer actions unless explicitly approved later

    ORGANIZATION_STAFF:
    read permitted organization information
    read stores permitted by approved scope rules
    no organization mutation
    no store creation or deletion
    no staff or membership administration

    STORE_OWNER:
    read organization information required for operation
    read and manage assigned stores
    read staff relevant to assigned stores
    no organization-wide administration
    no creation or management of unrelated stores
    no ownership-level organization actions

    STORE_MANAGER:
    read organization information required for operation
    read and manage assigned stores
    read staff relevant to assigned stores
    no organization-wide administration
    no creation or management of unrelated stores
    no organization membership administration

    STORE_STAFF:
    read assigned-store information needed for operation
    no organization administration
    no store administration
    no membership administration

    KIOSK_OPERATOR:
    only minimal staff-facing access required to operate or manage assigned kiosk/store workflows
    assigned-store scope only
    no organization administration
    no staff administration

    Owner invariants:
    An organization must never lose its final active ORGANIZATION_OWNER through normal membership mutation.
    Non-owner administrators cannot grant ORGANIZATION_OWNER.
    Ownership transfer must use an explicit controlled operation when implemented.
    Ordinary role-update endpoints must not silently perform ownership transfer.

    Organization context and JWT boundary:
    Do not place trusted organization or store authorization state in staff JWTs.
    The staff access JWT remains primarily user/session identity.
    Organization-scoped APIs should use explicit resource-oriented routes such as:
    `/api/v1/organizations/:organizationId/...`
    `/api/v1/organizations/:organizationId/stores/:storeId/...`
    The server must independently validate:
    authenticated user
    active organization membership
    organization identity
    required permission
    store belongs to the organization where applicable
    store is within the user's authorized scope where applicable
    A frontend active-organization selector is UI state only and is never a security boundary.

    Store scope:
    Store authorization must be explicit.
    A membership may have organization-wide/all-store access when its role and assignment permit it, or explicitly selected store scopes.
    Empty selected-store scope means no store access and must never be interpreted as all-store access.
    ALL_STORES and SELECTED_STORES must be represented unambiguously before Phase 3 authorization is implemented.

    Organization onboarding and activation:
    Organization registration and organization activation are separate actions.
    A user-submitted organization registration must never immediately create an operational ACTIVE tenant with unrestricted owner access.
    Registration may create a pending organization shell plus an onboarding application, but ordinary tenant operations remain unavailable until explicit activation.
    The onboarding/application lifecycle is separate from the operational organization status.
    Baseline application states:
    DRAFT
    SUBMITTED
    UNDER_REVIEW
    NEEDS_INFORMATION
    APPROVED
    REJECTED
    Baseline organization operational states:
    PENDING_ACTIVATION
    ACTIVE
    SUSPENDED
    ARCHIVED
    An APPROVED application may still be paired with organization status PENDING_ACTIVATION when commercial, payment, document, verification or contract prerequisites remain.
    Activation requirements must be configurable/evolving rather than one hard-coded universal checklist.
    Possible activation requirements include business information, organization documents, identity/business verification, commercial terms, pricing agreement, subscription selection, payment, enterprise contract and other SelfX-defined onboarding requirements.
    Phase 3 must not implement subscription/payment processing or document upload storage, but it must leave activation compatible with later automated billing, payment, document and verification signals.

    Applicant and initial owner handling:
    The submitting user may be recorded as the intended initial ORGANIZATION_OWNER.
    The intended owner membership must not provide normal tenant operation before organization activation.
    The required Phase 3 representation is an organization membership with role ORGANIZATION_OWNER and status PENDING_ACTIVATION until activation.
    Organization activation transitions the approved initial owner membership to ACTIVE as part of the explicit activation operation.
    Normal tenant guards must require both ACTIVE membership status and ACTIVE organization status.

    Tenant authorization guard for ordinary tenant operations:
    authenticated user
    active organization membership
    organization status == ACTIVE
    required permission
    store belongs to organization where applicable
    store is within the user's authorized scope where applicable
    allow
    Membership in a PENDING_ACTIVATION, SUSPENDED or ARCHIVED organization must not provide ordinary operational access.
    Explicit onboarding/status endpoints and SelfX platform review endpoints are separate from ordinary tenant business APIs.

    Platform approval domain:
    Organization review, approval, rejection, activation and suspension belong to the SelfX platform authorization domain.
    These actions must not be performed through merchant organization roles.
    Platform permissions should support concepts such as:
    ORGANIZATION_APPLICATION_REVIEW
    ORGANIZATION_APPLICATION_APPROVE
    ORGANIZATION_APPLICATION_REJECT
    ORGANIZATION_ACTIVATE
    ORGANIZATION_SUSPEND
    SELFX_SUPER_ADMIN may receive these permissions.
    Other SelfX staff/admin roles may receive only the explicit platform permissions granted to them.
    Approval and activation behavior must use centralized platform permission resolution and must not be hard-coded directly to one role inside controllers.

    Phase 3A implementation note:
    Centralized platform permission mapping lives in `backend/api/src/platform/platform-permissions.ts`, with enforcement in `backend/api/src/platform/platform-authorization.service.ts`.
    Applicant onboarding routes are `POST /api/v1/organization-applications`, `GET /api/v1/organization-applications`, `GET /api/v1/organization-applications/:applicationId`, and `POST /api/v1/organization-applications/:applicationId/submit`.
    Platform review and activation routes are under `/api/v1/platform`, including organization-application review commands and explicit organization activation/suspension commands.

    Phase 3B implementation note:
    Centralized merchant permission mapping lives in `backend/api/src/organizations/merchant-permissions.ts`, with active tenant enforcement in `backend/api/src/organizations/tenant-authorization.service.ts`.
    Normal active-tenant routes are `GET/PATCH /api/v1/organizations/:organizationId`, `GET /api/v1/organizations`, nested store routes under `/api/v1/organizations/:organizationId/stores`, and nested membership routes under `/api/v1/organizations/:organizationId/memberships`.
    These normal tenant routes remain separate from Phase 3A organization-application and platform-review routes.

---

17. Impersonation
    SelfX support impersonation must use a dedicated session bound to the exact
    authenticated SelfX administrator session. It remains active until explicitly
    ended, the administrator logs out, or that authentication session expires;
    do not impose a separate fixed impersonation timeout.
    The system must preserve:
    real SelfX actor
    assumed organization
    assumed store when relevant
    effective role/context
    start/end time
    selected application-wide Store role
    at most one active impersonation per authenticated administrator session;
    distinct login sessions for the same administrator remain independent
    repeating the same start request in one login session reuses its active
    impersonation; starting another Store replaces only that session's context
    ending impersonation affects only the authenticated session that owns it
    Impersonation must be:
    permission-controlled
    clearly visible
    revocable
    ended on authentication-session revocation/expiry
    fully audited
    Impersonation must never expose passwords, provider credentials, or integration secrets.

---

18. Kiosk Authentication
    Kiosks authenticate as devices rather than staff users.
    A new kiosk starts unpaired.
    An authorized administrator pairs it to:
    Organization → Store → Kiosk identity
    The kiosk then receives its own device credential/session.
    Device credentials must be:
    revocable
    rotatable
    renewable
    independently expiring
    invalidated when unpaired or suspended

---

19. Public API Authentication
    The initial Public API should use scoped API keys.
    API secrets should be shown only when created and stored hashed server-side.
    API key records should support:
    organization ownership
    scopes
    environment
    status
    creation time
    last-used time
    optional expiry
    rotation/revocation
    Public API credentials must follow least privilege.
    Future enterprise authentication such as OAuth client credentials may be added if required.

---

20. AI Provider Architecture
    SelfX must expose a provider-neutral Try-On domain.
    Required logical flow:
    Try-On Service → Queue → Generation Profile → Provider Router → Provider Adapter
    Provider-specific details must remain inside provider adapters/configuration.
    Initial provider:
    FASHN
    Try-On v1.6
    initial interactive profile mapped to a balanced real-time configuration
    Future providers may include:
    FASHN Try-On Max
    Google Virtual Try-On
    additional commercial providers
    future SelfX-hosted models
    Clients must never depend directly on provider-specific parameters or status names.

    Capability-based provider routing is configured independently per AI
    capability. `SELFX_GARMENT_PREVIEW_PROVIDER` selects the server-side
    garment-preview adapter and currently supports `fashn` and `openai`.
    `SELFX_TRYON_PROVIDER` selects the Virtual Try-On adapter and currently
    supports `fashn` and `google`. Provider keys are required only for selected
    providers: FASHN preview or FASHN Try-On requires `FASHN_API_KEY`; Google
    Try-On requires Google Cloud project/location/model configuration and
    resolves authentication through `google-auth-library` Application Default
    Credentials, with explicit credential variables remaining optional
    deployment overrides; OpenAI preview requires `OPENAI_API_KEY` and may use
    `GARMENT_EXTRACTION_OPENAI_MODEL`. A deployment using FASHN for both
    preview and Try-On must not require `OPENAI_API_KEY` or Google credentials.

    Jewellery Try-On uses a separate provider-neutral adapter boundary.
    `SELFX_JEWELLERY_TRY_ON_PROVIDER` selects the jewellery Try-On adapter and
    initially supports `perfect-corp`. Kiosk, Store dashboard and Public API
    clients must talk only to SelfX contracts. Jewellery provider inputs include
    the person image, jewellery product image/reference and explicit
    `jewelleryType`; SelfX must not select the jewellery route by guessing the
    type from product images. The Perfect Corp adapter uses the provider's
    type-specific 2D VTO file/task routes, uploads person and jewellery images
    through provider-issued signed upload requests, submits the asynchronous
    task and polls it through the existing SelfX execution boundary. Provider
    API keys remain server-side. Web, kiosk and Public API clients receive only
    SelfX statuses and stable SelfX error codes. Provider result URLs are
    temporary transport inputs and production kiosk results must be copied into
    SelfX-controlled storage before the customer session result is retained.

    Jewellery person capture requirements are a versioned, provider-neutral
    SelfX API contract resolved from the selected catalog product's stored
    `jewelleryType`. The contract identifies the target body region, framing
    guide, customer instruction, checklist, permitted person-input methods and
    required validation checks. Initial mappings are ring -> hand, bracelet ->
    wrist/lower forearm, necklace -> neck/shoulders/upper chest and earring ->
    face/ear. Earring capture must allow side-facing images where the face and
    at least one ear are clearly visible; it must not require both ears or a
    strict front-facing head pose. Kiosk allows camera capture, customer
    web/mobile may allow camera capture or upload, and Public API/internal Lab
    inputs are uploads.

    The authenticated kiosk product route
    `GET /api/v1/kiosk/catalog/products/:productId/capture-requirements` must
    resolve catalog ownership/fallback server-side and derive requirements from
    the stored product type. The internal Lab type route is
    `GET /api/v1/try-on-lab/jewellery/capture-requirements/:jewelleryType` and
    uses the same resolver. This contract defines required future checks but
    does not itself claim that OpenCV, landmarks or semantic validation has
    already run. Clients must not infer capture readiness from guidance alone.

    The production Flutter kiosk implements the selected-product portion of
    this contract: it fetches the authenticated product requirements before
    person capture, renders the matching static hand, wrist, neckline or
    face/ear guide, and preserves the selected product and type through
    generation. Jewellery capture uses the existing assisted countdown and
    technical image-validity checks, without applying garment body-coverage
    readiness rules to a jewellery close-up. Automatic required-region
    detection remains a separate semantic-validation milestone.

    The Flutter kiosk uses one shared Try-On screen family for garment and
    jewellery experiences. A centralized, provider-neutral presentation
    configuration resolves the active vertical's catalog mapping, customer
    nouns, icons, actions, physical-product-capture support and future capture
    guide/generation-visual family. Screens must consume that configuration
    rather than duplicating garment and jewellery pages or scattering vertical
    conditionals through the UI. This presentation configuration does not
    replace Store capability enforcement, selected-product capture requirements
    or backend provider routing.

    Jewellery person-image preflight uses a provider-neutral two-outcome
    contract: `PROCEED` or `RETAKE_OR_UPLOAD`. The backend independently enforces
    technical image validity before provider submission. Controlled SelfX
    clients may send compact semantic evidence produced from the resolved
    jewellery requirements: hand landmarks for rings/bracelets and pose
    landmarks for necklaces/earrings. Earring semantic evidence may satisfy the
    required-region check with one visible ear plus a visible face/nose.
    Semantic evidence contains booleans, analyzer identity and bounded
    confidence only; clients must never upload raw landmarks or pose histories.
    The backend validates this evidence, selects one prioritized corrective
    reason and fails closed when required analysis is unavailable. The internal
    Jewellery Lab is the first integration of this gate. Kiosk integration must
    use the same contract with the existing on-device analysis boundary before
    jewellery provider execution is considered complete for production.

    The customer kiosk jewellery UI has distinct acquisition paths: Browse
    Jewellery resolves the selected product's requirements before live person
    capture; Mobile Upload opens the device-authorized MODEL QR immediately and
    continues through preview to jewellery selection. Upload-first photos are
    rechecked against the selected product's requirements before reuse. Result
    and error photo replacement preserve the photo source (camera or phone).
    This UI change does not change provider routing or Store capability checks.
    Blur, recommended resolution, brightness and contrast are not customer-facing
    jewellery gates: they must not block submission or produce warning prompts.
    Customers may judge the normal preview and retake or upload another photo.

    Perfect Corp transport requirements remain technical validation rather than
    subjective quality scoring. Provider inputs must be decodable JPG, PNG or
    WebP images no larger than 10 MB, with each final image side between 640 and
    4096 pixels. SelfX may preserve aspect ratio and modestly upscale a person
    image whose shortest source edge is at least 480 pixels. Smaller person
    images must be rejected with a corrective error. Jewellery product images
    must already be at least 640 x 640 pixels when added to either the platform
    or Store catalog; SelfX must not enlarge low-resolution jewellery references
    because invented or softened product detail reduces Try-On fidelity. WebP,
    oversized and resized provider inputs are normalized server-side to JPEG.

    Perfect Corp execution is enabled only when
    `SELFX_PERFECT_CORP_JEWELLERY_TRY_ON_ENABLED=true` and
    `PERFECT_CORP_API_KEY` is configured. `PERFECT_CORP_API_BASE_URL` defaults
    to the official server, while `PERFECT_CORP_HTTP_TIMEOUT_MS` bounds each
    provider HTTP operation. A disabled, missing or invalid configuration must
    fail closed rather than routing jewellery requests through the garment
    provider.

    Production kiosk Try-On run contract:
    `/api/v1/kiosk/try-on/runs` is a shared endpoint for supported Try-On
    verticals. Existing clients may omit `tryOnVertical`, which defaults to
    `GARMENT` and keeps the existing `garmentImage` or catalog `productId`
    behavior. Jewellery requests must set `tryOnVertical=JEWELLERY` and provide
    either `jewelleryImage` plus explicit `jewelleryType`, or a jewellery catalog
    `productId` whose type is already configured in SelfX. Jewellery runs are
    allowed for Store-owned kiosks when their Store capability list includes
    `JEWELLERY_TRY_ON`. Store-owned and platform-owned kiosks both default to
    `GARMENT_TRY_ON` plus `JEWELLERY_TRY_ON`; administrators may disable either
    capability according to business needs. Platform-owned kiosks execute
    jewellery Try-On against the SelfX platform catalog. A missing Store identity
    on a non-platform device must never fall back to platform capabilities.

    Jewellery phone uploads reuse device-authorized customer upload sessions
    with the existing `MODEL` purpose. The Flutter Try-On session retains the
    selected jewellery product, vertical and server-resolved capture requirements.
    After preview confirmation it attaches the person asset to that same session
    and submits jewellery generation. An allowlisted `jewelleryType` query hint
    on the QR URL controls phone-page guidance only; it never authorizes an upload
    or selects the product/provider. Capability validation, technical image
    validation, expiry and cleanup retain the shared upload-service contracts.

    CORE VTO-1 implementation note:
    SelfX intentionally prioritized a guarded internal development Try-On Lab
    before Product Catalog implementation to prove the core person-image plus
    garment-image VTO loop. The lab uses `/app/try-on-lab` and
    `/api/v1/try-on-lab/runs`, is enabled only with `TRYON_LAB_ENABLED=true`,
    uses FASHN `tryon-v1.6` through a server-side provider adapter, and keeps
    FASHN prediction identifiers hidden behind SelfX UUIDv7 lab run IDs.

    OpenCV.js is used in CORE VTO-1 only as a browser-side image quality and
    preprocessing layer. It is lazy-loaded by the lab route, analyzes a
    downscaled copy, preserves original uploads as provider inputs, and does
    not perform generative Try-On, face recognition, biometric identification,
    body pose validation, or reliable full/upper/lower body detection.

    Uploaded-image preflight separates technical image validation from image
    quality analysis. Technical validation is authoritative and may block
    generation for non-images, unsupported image formats, invalid/corrupt or
    undecodable image data, unsafe MIME/signature mismatch, hard upload/request
    size limits, and invalid or zero dimensions. The SelfX API remains the
    authoritative validation boundary before provider submission.

    Image quality analysis is advisory for uploaded images. Blur, low
    brightness, overexposure, low contrast, unusual framing, low but technically
    valid resolution, person framing concerns and garment framing concerns are
    represented as provider-neutral warnings. The tester may re-upload or
    explicitly proceed anyway. If OpenCV analysis cannot complete after
    technical validation succeeds, SelfX records an
    `IMAGE_QUALITY_ANALYSIS_UNAVAILABLE` warning with unavailable/null metrics
    rather than treating the image as invalid or showing fake `0x0` dimensions.
    Current lab override state is ephemeral and provider-neutral; it must not
    add OpenCV-specific fields to the FASHN adapter contract.

    Garment preprocessing may produce an optional provider-neutral garment mask
    alongside the selected provider garment image. The SelfX execution contract
    may carry this mask between preprocessing and provider adapters, but
    provider-specific adapters must opt in before sending it to an AI provider.
    Unsupported adapters ignore the mask while still recording safe metadata
    such as whether a mask was generated.
    `GARMENT_MASK_GENERATION_ENABLED=true` enables only local placeholder mask
    generation for pipe testing. It does not perform real segmentation, call an
    external API or consume provider credits.

    OpenCV's primary future production role is live camera/capture quality
    guidance. Kiosk/live capture may use OpenCV more strictly because SelfX
    controls the capture process and can guide users before taking the photo.
    That future flow may progress from camera frames to OpenCV quality analysis,
    pose/body-landmark analysis, capture readiness and capture; CORE VTO-1 does
    not implement that live functionality.

    Because production asset storage, durable Try-On records, ProviderAttempt
    records, Redis/BullMQ and retention cleanup are not implemented yet, CORE
    VTO-1 uses temporary validated multipart upload, server-side Base64 data
    URI provider transport, `return_base64=true` where supported, and a bounded
    TTL in-memory lab run registry. These temporary pieces must be replaced by
    the approved durable Try-On, queue, storage, consent, entitlement/quota and
    retention phases before production VTO.

    The Lab multipart contract accepts exactly one `personImage` file field and
    one `garmentImage` file field, plus bounded provider-neutral resolver and
    quality metadata fields. Browser-side OpenCV quality analysis and MediaPipe
    body-coverage analysis must operate on derived/read-only analysis inputs;
    they must not replace, mutate or consume the original selected files. The
    original validated files remain the provider inputs. Resolver metadata is
    encoded as strings according to the API contract: optional unavailable
    values such as analysis confidence or absent body coverage are omitted or
    sent as the supported empty-string value, and arrays such as reason/warning
    codes are JSON-serialized. Clients must not append JavaScript `null`,
    `undefined`, plain objects, arrays or accidental `[object Object]` strings.
    Multipart envelope failures use stable multipart errors, while malformed
    resolver metadata uses stable resolution-metadata errors rather than
    generic image-processing failures.

    CORE VTO-1.1 implementation note:
    The internal authenticated Lab is an administrative/development tool. It
    shows an authorized-use notice instead of a customer consent checkbox:
    internal testers may proceed without click acknowledgement, but customer
    web, mobile and kiosk flows still require consent before camera access, photo
    upload or AI processing.

    CORE VTO-1.1 organized the Lab UI into Images, Generation setup and Result.
    CORE VTO-1.2 revises the default Lab flow to Images, Generate Try-On and
    Result, with automatic garment/profile resolution and only collapsed
    internal Advanced settings for development overrides. Upload cards use
    compact contained previews, person and garment cards sit side-by-side on
    desktop and stack on mobile, and Generate Try-On remains placed in the main
    workflow rather than as a detached header action. Completed runs show
    Person, Garment and Generated Try-On comparison panels with larger previews
    in a SelfX dialog. Try Another Garment preserves the person photo while
    clearing garment, garment-quality and run state. New Try-On clears both
    images, run state and warning overrides.

    CORE VTO-1.1 defines a provider-neutral current-run telemetry contract for
    the Lab response and UI. Safe fields include SelfX run ID, channel,
    provider display metadata, model, generation profile, garment category,
    garment photo type, created/started/completed timestamps, elapsed time,
    status, stable failure code, quality warning codes, quality override
    accepted, provider credit usage if safely available, and estimated provider
    cost only when derived from configurable provider pricing.

    Telemetry must not contain raw person images, raw garment images, generated
    Base64 telemetry fields, face/biometric embeddings, API keys, provider
    Authorization headers, provider prediction IDs in normal Lab UI, raw image
    contents or internal stack traces. Audit logs are not general analytics
    event storage. CORE VTO-1.1 does not create fake aggregate analytics,
    durable analytics tables or an analytics dashboard from the temporary
    in-memory registry. Durable TryOnRun, ProviderAttempt and telemetry
    persistence remains deferred to the approved production Try-On
    orchestration/storage phases.

    Provider-neutral channel concepts for Try-On telemetry are WEB_LAB,
    WEB_CUSTOMER, KIOSK, MOBILE, SHOPIFY, WOOCOMMERCE and PUBLIC_API. Only
    WEB_LAB is used in CORE VTO-1.1.

    CORE VTO-1.2 implementation note:
    Normal Try-On clients must not expose provider-style garment/category/photo
    controls as part of the default user workflow. The internal Lab now uses a
    provider-neutral automatic garment resolution pipeline for direct uploads:
    technical upload validation remains blocking, advisory OpenCV quality
    analysis remains separate, and a browser-only GarmentInputAnalyzer may
    lazy-load MediaPipe Tasks Vision Pose Landmarker to infer whether the
    garment reference image appears product-only/no-person, upper-body
    on-model, lower-body on-model, full-body on-model or unknown. This analysis
    estimates body coverage only; it does not classify fashion items, identify
    people, perform biometrics or solve flat-lay multi-item detection.

    The MediaPipe dependency is `@mediapipe/tasks-vision` version `0.10.35`.
    The Lab analyzer imports it dynamically from the Try-On Lab route so normal
    dashboard bundles do not include MediaPipe. The Tasks Vision WASM runtime is
    downloaded only when the analyzer is used from the version-pinned URL
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm`; the
    Pose Landmarker Lite model is downloaded at runtime from the versioned
    MediaPipe model asset
    `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`.
    These assets are not bundled into the repository in CORE VTO-1.2. If the
    package, WASM runtime or model cannot load, the analyzer must return
    unavailable analysis and the resolver must use the safe AUTO fallback unless
    separate technical image validation blocks the upload.

    A separate provider-neutral GenerationPolicyResolver combines garment
    source, trusted metadata, direct-upload body-coverage analysis, explicit
    user disambiguation and internal Lab overrides into SelfX category, garment
    photo type and generation profile. Only `DIRECT_UPLOAD` is active in this
    slice. `garmentSource` describes how the generation input was supplied
    (`DIRECT_UPLOAD`, `SELFX_CATALOG`, `SHOPIFY`, `WOOCOMMERCE`,
    `PUBLIC_API`), while `catalogSource` describes the merchant/catalog
    reference attached to the run (`SELFX_CATALOG`, `STORE_CATALOG`,
    `SHOPIFY`, `WOOCOMMERCE`, `CUSTOM_API`, `PUBLIC_API`). Only trusted
    server-side catalog or integration metadata may bypass direct-upload
    ambiguity analysis. Client-supplied catalog references are metadata and
    must not grant authorization or cross-Store access. Direct
    uploads that look upper-body on-model resolve to TOP/ON_MODEL, lower-body
    on-model resolves to BOTTOM/ON_MODEL, product-only resolves to AUTO/AUTO,
    and full-body on-model asks one focused disambiguation question. Low
    confidence and analysis-unavailable cases fall back to AUTO where safe and
    record resolution confidence/source telemetry.

    KIOSK-5B applies the same provider-neutral principle to kiosk acquisition:
    customer-acquired garment photos are not blindly treated as ON_MODEL.
    Credible person/body context may resolve to ON_MODEL; product, hanger,
    isolated or unknown references use AUTO unless a stronger trusted signal is
    available. Kiosk ModelCoverage is internal-only session/request metadata
    (`UPPER_BODY`, `LOWER_BODY`, `FULL_BODY`, `UNKNOWN`) used to prevent known
    incompatible paid submissions before provider execution. Customer UI must
    translate incompatibility into plain guidance and never render coverage
    enum values, provider requirements or compatibility matrices.

    KIOSK-5B.1 requires phone-uploaded model/person photos to resolve
    ModelCoverage from still-image content before acceptance. Do not infer
    coverage from CaptureScope, selected category or garment intent for phone
    uploads. Android may use the existing ML Kit pose stack with still-file
    input behind a provider-neutral ModelCoverageAnalyzer. Windows has no
    approved still-image pose runtime in this slice and must fail safe as
    analysis unavailable/UNKNOWN. TOP coverage follows the existing upper-body
    semantics and must not require knees, ankles or feet; UNKNOWN remains
    incompatible before provider execution. Garment phone uploads do not run
    model coverage analysis. KIOSK CAMERA FINAL-STILL COVERAGE VERIFICATION
    DEFERRED.

    FULL_OUTFIT is represented as a provider-neutral garment intent distinct
    from ONE_PIECE. FASHN-specific handling remains inside the adapter boundary;
    CORE VTO-1.2 does not add product catalog, commerce sync, durable
    TryOnRun/ProviderAttempt persistence, kiosk/live camera capture or paid
    provider tests.

---

21. Provider Routing
    A normal Try-On uses one active provider attempt at a time.
    SelfX must not automatically send each customer image to every provider.
    Initial strategy:
    Primary provider + policy-controlled fallback/spillover
    Routing may later consider:
    generation profile
    channel
    provider capability
    health
    available capacity
    cost
    privacy policy
    organization entitlement
    regional requirements
    Fallback to another provider must only occur when policy permits it.
    Parallel provider calls are reserved for deliberate benchmarking or another explicitly approved workflow.

---

22. Provider Capacity and Queueing
    SelfX owns queueing and provider capacity management.
    Each provider may have:
    concurrency limits
    request-rate limits
    temporary throttling
    availability constraints
    When eligible provider capacity is full, the request remains queued instead of being discarded.
    If another provider is permitted and has capacity, policy may route the job there.
    SelfX must support tenant fairness and workload priority so one organization cannot consume all available capacity.
    Interactive kiosk requests may receive higher priority than lower-priority bulk/background workloads.

---

23. Try-On and Provider Attempts
    A Try-On is the business-level request.
    A provider attempt is one execution of that Try-On against a provider.
    One Try-On may therefore have multiple attempts due to retry or approved fallback.
    Provider attempts should retain operational metadata such as:
    provider
    model
    provider request ID
    generation profile
    status
    timestamps
    latency
    normalized error
    provider usage/cost
    The customer sees the canonical SelfX Try-On state, not raw provider state.
    Exact Try-On and provider-attempt tables belong in the database schema document.

---

24. AI State, Retry, and Health
    SelfX owns the canonical Try-On state machine.
    Typical states may include:
    CREATED
    VALIDATING
    QUEUED
    PROCESSING
    COMPLETED
    FAILED
    CANCELLED
    Exact state definitions will be finalized in workflow/schema design.
    Retry policy must distinguish temporary failures from unrecoverable input/content errors.
    Retryable failures use bounded retries, exponential backoff, and jitter.
    Provider callbacks/webhooks should be preferred where reliable, with polling/reconciliation as recovery.
    Provider health must be monitored separately from SelfX platform health.
    Routing should support degraded/circuit-breaker behavior when a provider is failing.
    Provider/model changes should be benchmarked for quality, latency, failure rate, and cost before becoming defaults.

---

25. Object Storage and Media
    SelfX should initially use Cloudflare R2 through an S3-compatible storage abstraction.
    Customer photographs and generated Try-On images must be private by default.
    Clients should use short-lived signed upload/read URLs where appropriate.
    Large images should upload directly to object storage instead of always passing through the API server.
    PostgreSQL stores asset metadata and ownership; object storage stores the binary files.
    Original assets and derived assets should be modeled separately.
    Provider-facing normalized images should not destructively replace the only original copy.
    Assets must have ownership or an explicit linked business resource from which authorization can be derived.
    Organization-owned assets include product garment images and organization logos.
    Customer-owned/sensitive assets include customer person images.
    Try-On generated/derived assets include generated results, derived provider inputs, and physical customer-session garment captures.
    Arbitrary orphaned assets with both organization/customer ownership unset are not allowed unless the asset type explicitly justifies it.
    Store Manager access to a generated Try-On result must never imply access to the original customer person image.
    Large image blobs and secrets must never be placed in queue payloads.

---

26. Image Retention
    Customer original photographs and generated Try-On images must follow the approved 7-day retention policy.
    Retention start points:
    customer person image expires no later than 7 days from successful upload/storage creation
    physical customer-session garment capture expires no later than 7 days from successful upload/storage creation
    generated Try-On result expires no later than 7 days from successful result creation/storage
    derived sensitive provider inputs inherit an equal or shorter retention period
    Product/garment catalog images follow the product/catalog lifecycle and are not deleted after seven days.
    If a later legal/product policy requires earlier deletion, earlier deletion wins.
    Use:
    SelfX cleanup/retention jobs
    object-storage lifecycle rules as a safety net
    After customer image deletion, permitted non-image history may remain according to the PRD and later database/retention design.
    Customer consent must be recorded durably where required.
    `tryon_sessions.consent_recorded_at` may exist for workflow convenience, but it is not sufficient as the long-term consent/audit design.
    Consent records must not store raw customer images or unnecessary sensitive content.

---

27. Redis and BullMQ
    Redis is ephemeral infrastructure, not the permanent business database.
    Approved uses include:
    BullMQ
    rate limiting
    short-lived caching
    provider capacity coordination
    distributed locks where justified
    BullMQ handles asynchronous work.
    Queue jobs should normally carry lightweight IDs such as `tryOnId` and `attemptId`.
    Logical queue concerns may be separated for:
    Try-On orchestration
    provider-specific work
    webhook delivery
    maintenance
    Workers must be idempotent.
    PostgreSQL remains authoritative for durable workflow state.
    A reconciliation mechanism must be able to repair inconsistent DB/queue states.

---

28. Kiosk Architecture
    The kiosk is a dedicated Flutter application.
    The customer mobile app is a separate Flutter application.
    They may share safe Dart packages, generated API clients, and design tokens, but should not be one large conditional application.
    The kiosk must support:
    device pairing
    device credential renewal
    heartbeats
    remote configuration
    catalog caching
    guided customer photo capture
    guided garment capture for Scenario 2
    asynchronous Try-On status
    QR handoff
   diagnostics
   remote management
   session cleanup
   app-version tracking
   Android is the primary commercial deployment platform for SelfX-rented
   kiosks. Windows remains a fully supported secondary kiosk and desktop
   camera-testing platform.
   KIOSK-1 starts kiosk hardware validation with a standalone Flutter Windows
   desktop app in `kiosk`.
   KIOSK-1 is not the full managed kiosk Try-On application and does not
   require kiosk pairing, device authentication, catalog sync, SelfX API
   upload, FASHN or another provider.
   Integrated cameras and external USB/UVC webcams are treated consistently as
   provider-neutral `CameraDevice` values behind `CameraService`.
   The app must enumerate available cameras, allow operator selection, persist
   only safe local `preferredCameraId` configuration, avoid assuming index `0`,
   rediscover cameras when a preferred device is unavailable and recover safely
   from initialization, capture and disconnect failures.
   The selected KIOSK-1 Windows camera backend is Flutter `camera` with
   `camera_windows`.
   It is chosen for official Flutter ownership and reliable Windows
   preview/still-capture support in this phase.
   Its limitation is that Windows live image streaming is not exposed, so
   KIOSK-2 live OpenCV and body-landmark capture readiness may replace the
   camera adapter behind the same application boundary.
   `camera_windows` uses Windows camera platform integration through the
   Flutter plugin implementation; SelfX-specific code must not depend directly
   on plugin APIs outside the adapter.
   `opencv_dart` is used for KIOSK-1 still-image quality analysis after
   capture.
   The original capture is preserved locally and analysis operates on a
   derived/downscaled copy.
   Quality analysis checks decode validity, dimensions, blur/sharpness,
   brightness, overexposure and contrast using a versioned threshold profile
   aligned with SelfX image-quality semantics.
   Quality states are `PASS`, `WARNING` and `BLOCKED`; advisory quality
   warnings normally allow local **Use Photo**, while technical invalidity
   blocks use.
   OpenCV analysis failure produces `IMAGE_QUALITY_ANALYSIS_UNAVAILABLE` and
   must not be treated as capture invalidity.
   Live OpenCV, live frame streaming, pose/body landmarks and automatic
   body-coverage validation are deferred to KIOSK-2.
   Temporary captures are local only, cleaned on replacement/session reset where
   practical, and must not be committed or uploaded during KIOSK-1.
   Flutter kiosk UI mirrors the SelfX design language with Flutter-native
   components rather than React/shadcn or React/Mantine components.
   KIOSK-1.5 keeps `kiosk` as one Flutter kiosk app and adds Android as
   the primary build target without removing Windows support.
   The shared kiosk UI/session flow remains independent of platform camera
   plugins through `CameraService`.
   Android initially uses Flutter `camera` with the endorsed CameraX
   implementation. Windows continues to use Flutter `camera` with
   `camera_windows`.
   A direct Android UVC stack is intentionally deferred until SelfX tests the
   certified Android box/webcam combination and proves CameraX does not expose
   the required external camera.
   Android capture requires only camera permission; microphone permission must
   not be requested for still-image capture.
   Local preferred camera IDs are platform-scoped device preferences and are
   not server configuration.
   Local camera orientation calibration is also device-local physical
   configuration. The shared SelfX camera-orientation resolver owns Auto, 0,
   90, 180 and 270 degree modes and must be consumed by preview, still capture,
   live-analysis metadata and TargetSubjectRegion coordinate semantics.
   Manual 0/90/180/270 calibration remains available for connected cameras even
   when external-camera sensor orientation metadata is unavailable or
   unreliable; missing metadata affects Auto internals only.
   KIOSK-6A SaaS runtime configuration must not manage camera orientation in
   this phase.
   Android commercial kiosk screens are portrait-first because SelfX currently
   deploys/rents primarily 32-inch and 42-inch vertically mounted displays.
   These physical sizes are commercial deployment characteristics, not
   hardcoded Flutter layout dimensions. Kiosk screens must adapt from actual
   logical viewport dimensions and aspect ratio. Windows remains responsive in
   portrait and landscape desktop/window operation.
   Android immersive/fullscreen presentation is an app foundation only.
   Production dedicated-device operation requires later Android lock-task,
   device-owner or managed-device configuration and must not be improvised in
   the app.
   The current still-image OpenCV brightness metric is whole-frame based and
   can pass a backlit subject when a bright background dominates the frame.
   KIOSK-2 must add subject-aware analysis such as person/torso/face exposure,
   background exposure and backlight ratio before using live readiness signals.
   Before broad SelfX rental rollout, kiosk production architecture must add
   device identity, provisioning, store/organization assignment, device auth,
   heartbeat/online state, app/version reporting, remote configuration, camera
   health, diagnostics, controlled kiosk mode and fleet management.
   SelfX should certify known-good hardware through a future SelfX Certified
   Kiosk Profile instead of promising unrestricted Android box/webcam support.
   KIOSK-1.5 does not implement fleet backend, live vision, provider execution,
   SelfX API upload, product/catalog flow or QR handoff.

   KIOSK-1.6 adds an explicit client capture workflow state model to the shared
   Flutter kiosk app: preview, preparing, countdown, capturing, analyzing,
   review, photo ready and error. This is local client workflow state, not
   durable server workflow state. It prevents double capture, countdown timer
   races, delayed capture after cancellation and ambiguous error recovery, and
   leaves a clear point for KIOSK-2 live readiness analysis to replace scripted
   guidance later without rewriting camera adapters.

   KIOSK-1.6 customer capture uses **Take Photo** to start a scripted countdown
   and removes instant customer **Capture Now**. The countdown defaults to 5
   seconds and supports only local operator preferences of 5, 10 or 15 seconds.
   Countdown, shutter and capture-success sounds are output-only, enabled by
   default, configurable off locally and must not require microphone permission.
   Audio failure must never block capture. Capture-success audio must be emitted
   only after a still image is actually captured.

   KIOSK-1.6 guidance is time-based instruction only. It must not claim live
   detection of person position, multiple people, body coverage, lighting,
   distance, pose stability or readiness. Countdown completion captures exactly
   one still image, preserves the original local temporary capture, runs the
   existing post-capture OpenCV quality analysis and opens Review. Technical
   invalidity may block **Use Photo**; quality warnings and OpenCV analysis
   unavailability remain advisory.

   **Use Photo** transitions to Photo Ready. The Photo Ready **Continue** action
   remains a temporary local placeholder until the approved product/catalog and
   Try-On submission phases. KIOSK-1.6 does not upload images, call provider
   services, implement product selection, introduce fleet/device auth or add
   live vision.

   KIOSK-1.6.1 keeps the live camera preview reserved for the customer image,
   static framing guide and future camera-specific KIOSK-2 overlays. Countdown
   and customer guidance render outside the preview in a `CaptureGuidancePanel`,
   below the preview in portrait layouts and beside it in wide layouts.

   Capture audio is isolated behind `CaptureAudioService` so Android and
   Windows share the same capture semantics while platform playback details stay
   replaceable. The local `captureAudioProfile` setting supports Soft, Classic,
   Digital and Minimal profiles backed by bundled offline assets. Production
   spoken cues require supplied or recorded local assets; network TTS and random
   third-party/copyrighted audio are not part of this slice.

   KIOSK-1.6 portrait capture presentation prioritizes SelfX header/status, a
   large/tall live camera preview, future-friendly full-body framing canvas,
   distance-readable guidance and lower-region touch actions. The same shared
   Flutter screens serve Android and Windows; do not fork separate
   Android/Windows or 32-inch/42-inch screen implementations.

   Dedicated API Gateway or edge API-management infrastructure is intentionally
   deferred. The current backend remains Clients -> SelfX NestJS API. Revisit a
   gateway when Public API commercialization, significant partner/commerce
   traffic, centralized per-client rate limiting/quotas, WAF/edge policy,
   multiple independently routed backend services or meaningful cross-channel
   API-management complexity makes it necessary. Tenant authorization must
   remain inside SelfX application services even if a gateway is introduced.

   KIOSK-2A adds local live capture intelligence to Android without changing the
   server/backend path. The camera path is:

   ```text
   Camera -> LiveCameraFrame -> FrameAnalysisScheduler
          -> PersonPoseAnalyzer
          -> PrimarySubjectResolver / LiveImageQualityAnalyzer
          -> CaptureReadinessEngine -> CaptureGuidancePanel
   ```

   `LiveCameraFrame`, `FramePixelFormat`, frame dimensions, timestamp, rotation
   and plane metadata are SelfX-owned semantics. Flutter CameraX and ML/pose
   plugin classes must stay inside adapters and must not leak into widgets or
   capture policy.
   Rotation metadata must include the effective SelfX orientation correction so
   pose/readiness analysis receives upright semantics. If a 90 or 270 degree
   correction is active, oriented frame dimensions and normalized target-region
   transforms must account for width/height swapping.

   Android KIOSK-2A uses the Flutter `camera` image-stream mechanism where the
   selected Android hardware exposes it. Windows remains KIOSK-2B for live
   frames because `camera_windows` does not expose image streams. Unsupported
   live streaming must fall back to KIOSK-1.6 scripted assisted capture without
   crashing or invalidating the camera.

   The current Android pose adapter uses Google ML Kit Pose Detection in stream
   mode. This active adapter exposes only one tracked/prominent pose and
   requires the person's face to be present. Its analyzer capability must be
   represented as single-primary / `supportsMultiplePeople = false`. The app
   must not infer that only one human exists in the scene merely because ML Kit
   returned one pose, and must not claim reliable background-bystander or
   competing-person detection on this path.

   Windows KIOSK-2B candidate approaches to evaluate separately include a
   maintained Flutter camera adapter with Windows image streaming, a SelfX native
   Windows Media Foundation adapter, or another proven frame-capable Windows
   implementation. KIOSK-2A does not select or replace the Windows backend.

   Live frame analysis is sampled and adaptive. The initial target is about
   three analyzed frames per second, centralized in scheduler configuration.
   If analysis latency exceeds the target interval, the scheduler may reduce
   cadence toward 2 FPS or 1 FPS. Camera preview smoothness has priority over CV
   analysis throughput.

   The `FrameAnalysisScheduler` enforces newest-frame-wins backpressure: only
   one analysis runs at a time, stale pending frames are replaced/dropped and no
   unbounded local frame queue is created. Do not use Redis, BullMQ or server
   queues for local camera frames.

   `PrimarySubjectResolver` is provider-neutral and converts pose/person
   observations into a local ephemeral PrimarySubject: the prominent/target
   customer selected as the model for this capture session. It uses visual
   prominence signals such as apparent body area, centrality, capture-guide
   overlap, pose visibility and confidence rather than true physical distance.
   Widgets and camera adapters must not own subject selection.

   KIOSK-2C adds a customer-facing kiosk shell before capture. The shared
   Flutter app starts on a local/offline idle presentation with static or
   slideshow semantics, then routes **Start Try-On** to CaptureScope selection
   and the existing capture pipeline. The presentation model is provider-neutral
   and local-first so a future CMS/fleet source can supply assets without
   rewriting the kiosk home. The bundled SelfX video is the default local
   asset for all kiosks until organization/kiosk-specific wallpapers are managed
   from the SaaS dashboard and synced to devices.

   Operator settings are protected by local operator access. The home contains
   no visible settings button; a hidden top-left double-tap hotspot reveals an
   operator icon for a short configured duration. The icon opens a 6-digit PIN
   challenge. UI widgets must call the `OperatorAccessVerifier` boundary and
   must not hardcode production PINs, persist plaintext PINs or log PIN input.
   A demo/local verifier may use a derived verifier value for development.

   Operator access lockout is local and bounded: five failed attempts lock
   operator access for 60 seconds. Lockout does not block the customer
   **Start Try-On** path. Successful unlock grants settings access only for the
   current settings visit; returning from settings re-locks operator access.

   Camera Settings remains local device configuration and is grouped into
   Camera, Capture, Display, Diagnostics and System sections. Settings screens
   must be vertically scrollable and responsive in Android portrait and Windows
   portrait, landscape and narrow desktop windows.

   SELFX-DESIGN-SYSTEM-2 refines operator settings into Camera, Capture,
   Display, Audio, Diagnostics and System categories. Wide layouts may use a
   premium navigation rail/sidebar; narrow and portrait layouts must adapt with
   tabs or stacked controls. The normal Camera category must show
   human-readable camera names first, connection status and resolution. Raw
   hardware IDs belong under Diagnostics or hardware details. The camera
   preview is bounded and aspect-ratio preserving so it does not dominate
   configuration.
   The Camera category includes an operator-only Camera Orientation control
   with Auto, 0, 90, 180 and 270 degree choices. Changing it updates the local
   preview immediately for hardware calibration. The control remains visible
   for connected external cameras even when sensor orientation metadata is
   unknown or unreliable. Customer-facing capture never shows this control.

10. Cross-Application Design Tokens

    The SelfX primary action and active/selected control color is `#FF7119`
    with white foreground. Implement this through semantic tokens in the
    web semantic tokens, shared UI package and Flutter kiosk theme. Do not scatter
    the literal across pages.

    Required semantics include primary, primary hover, primary pressed,
    on-primary foreground, secondary/inactive controls, ghost controls, danger,
    disabled, surfaces, borders, focus, text, status colors, radius, spacing
    and shadows.

    SaaS web should use a premium modern SaaS visual language and Shadcn-first
    interaction patterns. Windows, mobile and kiosk applications should use solid
    premium surfaces rather than glassmorphism: solid white/light cards, clear
    neutral borders, restrained shadows and readable hierarchy.
    Flutter implementations should use reusable solid SelfX button primitives
    rather than one-off blur/translucent controls. Customer wallpaper/slideshow
    imagery remains supported, but controls over imagery must stay readable
    through solid surfaces or simple scrims rather than blurred glass.

    Primary buttons use orange background, white text and orange border.
    Secondary/inactive and outline buttons use white/light backgrounds, dark
    text and semantic neutral borders. Danger/destructive actions stay
    semantically red. The requested orange/white combination may need an
    accessible action variant before formal WCAG AA compliance.

   The PrimarySubject lock uses ephemeral spatial/pose continuity such as
   normalized region overlap, center proximity, size similarity and short time
   continuity. It must not use face recognition, embeddings, identity
   recognition or persistent tracking identifiers. Once readiness starts the
   final 3/2/1 countdown, the selected PrimarySubject must not silently switch to
   another visible person. If the locked subject becomes absent for stable
   evidence, final countdown may pause/cancel and return to readiness guidance.

   `TargetSubjectRegion` is a normalized provider-neutral region
   `(x, y, width, height)` relative to the full live frame/still image. Regions
   are clamped to image bounds, include safe margins and preserve enough
   customer/garment context for future preparation. KIOSK-2A.1 does not perform
   destructive crops or provider-specific crop sizing.

   `CaptureReadinessEngine` consumes PrimarySubject semantics rather than
   arbitrary pose output. Readiness asks whether the selected model is ready for
   the selected CaptureScope, considering body coverage, centering/framing,
   subject lighting, sharpness, stability and analyzer availability. READY
   requires stable/debounced samples, not one lucky frame.

   CaptureScope values are TOP, BOTTOM and FULL BODY. They are customer-facing
   framing scopes, not final garment taxonomy. TOP emphasizes upper-body
   visibility, BOTTOM lower-body visibility and FULL BODY shoulders/hips/knees/
   ankles. FULL BODY may later resolve to ONE_PIECE, FULL_OUTFIT or other
   canonical garment semantics. Because current ML Kit pose detection requires
   face visibility, BOTTOM must retain enough full-person/face framing for pose
   continuity. BOTTOM emphasizes lower-body readiness; it must not crop the live
   camera to legs only.

   Explicit multi-person awareness is deferred. Future MediaPipe or person
   detector work may return multiple observations to `PrimarySubjectResolver`
   for dominant-person selection and ambiguity handling if hardware testing
   shows frequent wrong-person targeting, prominent-person switching,
   bystanders materially reducing generation quality or store requirements for
   explicit two-person ambiguity detection.

   Live image quality uses downsampled/derived frame data and subject-aware
   luminance around the PrimarySubject/TargetSubjectRegion where practical to
   improve on the KIOSK-1 whole-frame brightness limitation. Guidance remains
   customer-friendly and must not display technical CV metrics, fake distance
   values or landmark confidence.

   Readiness has a bounded window. Timeout exposes **Try Again** and **Capture
   Anyway**. Capture Anyway bypasses readiness/quality warnings only and must not
   bypass unavailable camera, still-capture failure, corrupt images, decode
   failure or other technical invalidity.

   Local diagnostics may expose safe performance data for operators/developers:
   target/effective analysis FPS, dropped frames, analysis duration, pose
   latency, image-quality latency, readiness state, PrimarySubject lock state,
   visual prominence, normalized target region, tracking age, analyzer mode and
   multi-person awareness as unsupported for ML Kit. Diagnostics must not log or
   show frame bytes/base64, raw landmarks, face data, stack traces or provider
   secrets.

   Future KIOSK-3 target-only preparation must not blindly treat every visible
   person as the Try-On model. The approved future target flow is:
   original captured still -> PrimarySubject/TargetSubjectRegion ->
   TargetSubjectExtractor -> padded target model image -> SelfX API ->
   VTO provider -> generated target region -> TargetSubjectCompositor -> final
   image. The selected customer should receive the garment change; unrelated or
   background people should remain unchanged. KIOSK-2A.1 does not implement
   FASHN/provider generation, extraction or compositing.

   API Gateway remains deferred for KIOSK-2A. This phase does not introduce
   provider calls, Try-On upload, product/catalog flow, QR handoff, fleet/device
   backend, Redis/BullMQ, R2 or billing.

   KIOSK-3A connects the existing Flutter kiosk flow to real Try-On generation
   through the SelfX backend:

   - approved request path: Flutter kiosk -> SelfX NestJS API ->
     provider-neutral Try-On service -> provider adapter;
   - Flutter kiosk must not call FASHN/provider APIs directly and must not hold
     `FASHN_API_KEY` or provider credentials;
   - until production kiosk device authentication is implemented, the
     development bridge may use the existing authenticated Try-On Lab endpoint
     only when explicitly configured with a development access token;
   - the development bridge remains disabled when `SELFX_KIOSK_API_BASE_URL` or
     `SELFX_KIOSK_DEV_ACCESS_TOKEN` is absent;
   - backend Lab access remains guarded by authenticated Platform or active
     Store-role access and `TRYON_LAB_ENABLED=true`;
   - KIOSK-3A uses temporary local garment images through a customer-friendly
     picker/preview mapped to provider-neutral garment input metadata. Raw path
     entry, milestone labels and garment intent/photo-type override controls
     must not appear in normal customer UI. Catalog, physical garment capture
     and commerce garment sources remain future adapters;
   - the accepted full-resolution still remains the person source. When
     `TargetSubjectRegion` metadata is available, the kiosk prepares a padded
     target image from the original still; otherwise it submits the full frame;
   - generated results are displayed directly. Target-only extraction,
     provider-result compositing and background-person preservation are future
     phases;
   - create-run is asynchronous and followed by bounded polling. Retry polling
     for an existing run must not create another paid submission;
   - customer UI must show safe status/failure language and must not expose
     provider names, provider prediction IDs, raw HTTP errors, image bytes,
     Base64 telemetry, access tokens or provider secrets;
   - no new database tables, migrations, durable TryOnRun records, Redis/BullMQ,
     R2 assets, API Gateway, billing or fleet/device backend are introduced by
     KIOSK-3A.

   KIOSK-4A adds the production device provisioning foundation:

   - unpaired kiosks call `POST /api/v1/kiosk/provisioning/sessions` to receive
     a backend-generated six-digit numeric code, `pairingSessionId`,
     private provisioning secret, `expiresAt` and `serverTime`;
   - pairing codes are digested with server-only `KIOSK_PAIRING_CODE_PEPPER`,
     are valid for exactly `KIOSK_PAIRING_TTL_SECONDS=480` seconds and are
     never authoritative when generated by Flutter;
   - kiosk polling uses `GET /api/v1/kiosk/provisioning/sessions/:sessionId`
     with the provisioning secret header and returns only `WAITING`, `PAIRED`
     or `EXPIRED` plus the one-time grant when paired;
   - superadmin pairing uses `POST /api/v1/admin/kiosks/pair`, validates
     `PLATFORM`, `ORGANIZATION` or `STORE` assignment and atomically claims the
     pending pairing session before creating a `KioskDevice`;
   - STORE assignment validates the selected store belongs to the selected
     organization;
   - one-time provisioning exchange uses
     `POST /api/v1/kiosk/session/exchange` and returns device credentials only
     to the physical kiosk;
   - device access tokens use the dedicated `typ: "kiosk_device_access"` and
     must not be confused with human `typ: "access"` tokens;
   - kiosk refresh credentials are per-device, persisted as HMAC digests and
     rotated through `POST /api/v1/kiosk/session/refresh`;
   - `GET /api/v1/kiosk/session/me` and `POST /api/v1/kiosk/heartbeat` reload
     current device status/assignment from the database so revoked or reassigned
     devices do not rely on stale JWT organization/store claims;
   - only `ACTIVE` devices may use device-authenticated kiosk APIs. `INACTIVE`
     blocks operation without deleting the device record, `REVOKED` invalidates
     refresh sessions, and `DELETED` is a soft-delete state hidden from normal
     fleet lists;
   - superadmin lifecycle APIs support activate, deactivate, revoke and delete
     operations with platform permissions and audit entries;
   - Flutter stores the device refresh credential in OS-backed secure storage.
     The short-lived access token lives in memory;
   - Flutter uses the device session controller as the central access-renewal
     path. Heartbeat, runtime configuration, production Try-On and customer
     upload gateways request access through this path, refresh once on
     `DEVICE_TOKEN_EXPIRED` or first `DEVICE_TOKEN_INVALID`, persist the rotated
     refresh credential before committing the new in-memory access token, and
     retry the original request once;
   - `DEVICE_TOKEN_EXPIRED` is a recoverable access-token condition. Malformed
     or unverifiable device JWTs remain `DEVICE_TOKEN_INVALID`; Flutter may try
     one refresh before treating the original request as failed;
   - only `DEVICE_UNPAIRED`, `DEVICE_REVOKED`, `DEVICE_DELETED` and the
     intentionally blocking `DEVICE_INACTIVE` lifecycle state clear secure
     device credentials and return the kiosk to pairing/blocked startup;
   - network timeout, 408, 429, 5xx, heartbeat failure, runtime configuration
     sync failure, customer-upload failure and provider/Try-On failure must not
     clear pairing or delete the persisted refresh credential;
   - revocation sets the device to `REVOKED`, revokes refresh sessions and makes
     the kiosk return to pairing after auth rejection;
   - KIOSK-4A uses single-instance in-memory request limiting for anonymous
     provisioning creation. One-time grant verification is database-backed via
     `grantConsumedAt`; Redis remains deferred until the approved queue/fleet
     scale phase;
   - production kiosk Try-On is implemented in KIOSK-4B. The KIOSK-3A
     development bridge remains historical/internal-lab architecture only and
     is not used by normal paired kiosks.

   KIOSK-4B connects paired kiosk device identity to production Try-On:

   - production routes are `POST /api/v1/kiosk/try-on/runs` and
     `GET /api/v1/kiosk/try-on/runs/:runId`;
   - routes require `Authorization: Bearer <device-access-token>` with
     `typ: "kiosk_device_access"` and must reject human access tokens;
   - every request reloads the current `KioskDevice` from the database and
     requires `ACTIVE` status. `INACTIVE`, `REVOKED`, `DELETED` and unpaired
     devices are rejected;
   - `PLATFORM`, `ORGANIZATION` and `STORE` execution context is derived
     server-side from the current device record, not from Flutter fields or JWT
     organization/store claims;
   - production kiosk Try-On does not depend on `TRYON_LAB_ENABLED`; that flag
     gates only `/api/v1/try-on-lab/runs`;
   - the Lab and production kiosk endpoints use the same provider-neutral Try-On
     execution service and centralized FASHN adapter;
   - `FASHN_API_KEY` remains server-side only on `@selfx/api`;
   - create-run requires `clientRequestId`. `(kiosk_device_id,
     client_request_id)` is unique so retries return the same SelfX run and do
     not submit duplicate paid provider generations;
   - `KioskTryOnRun` stores run ownership, assignment context, safe provider
     metadata, execution status, result/error and expiry. It does not store raw
     person or garment input bytes;
   - status/result reads are scoped to the creating kiosk device;
   - Flutter generation uses the existing device session controller and refresh
     flow. It no longer requires `SELFX_KIOSK_DEV_ACCESS_TOKEN` for the normal
     paired path;
   - if device authorization is rejected during generation, Flutter clears
     device credentials and routes back to pairing. Heartbeat remains
     independent of generation traffic.

   KIOSK-4C adds secure customer mobile photo upload for paired kiosks:

   - Flutter reaches the KIOSK-4C photo source choice after garment
     selection/preview, with CaptureScope resolved internally from the existing
     provider-neutral garment semantics;
   - device-authenticated kiosks create sessions through
     `POST /api/v1/kiosk/customer-upload-sessions`;
   - bodyless device requests, including customer-upload create/status/cancel
     and consume, must not send `Content-Type: application/json`. JSON
     `Content-Type` is reserved for requests with an actual JSON body, and
     multipart uploads must let the HTTP client set its boundary;
   - kiosk status, cancellation and consumption use device-authenticated
     session routes and must reload current device state before access;
   - Flutter mobile-upload session creation uses the existing kiosk device
     session controller. `DEVICE_TOKEN_INVALID` and `DEVICE_TOKEN_EXPIRED`
     use one forced device-token refresh and retry the original request once.
     `DEVICE_UNPAIRED`, `DEVICE_REVOKED`, `DEVICE_DELETED` and
     `DEVICE_INACTIVE` return to pairing. Non-auth upload failures, including
     HTTP 400 validation, 409 conflict, 429, 5xx, timeout and connection
     failures, must not clear a healthy kiosk pairing;
   - public phone routes are capability-only under
     `/api/v1/customer-uploads/:capability/*` and never accept kiosk IDs,
     organization IDs, store IDs or object keys from the browser;
   - the QR capability is at least 256 bits of entropy, is stored only as an
     HMAC digest using server-only `KIOSK_CUSTOMER_UPLOAD_TOKEN_PEPPER` and
     expires after `KIOSK_CUSTOMER_UPLOAD_TTL_SECONDS=300`;
   - signed upload and read URLs are short-lived, generated server-side and
     bounded by the remaining session lifetime;
   - object storage configuration is server-only. Browsers and Flutter must not
     receive storage credentials;
   - backend validation checks declared MIME type, file signature, byte size and
     image dimensions for JPEG, PNG and WebP before setting `READY`;
   - cancellation, replacement, rejection, expiry and consumption must not leave
     a valid reusable customer upload capability. Stored objects are deleted
     best-effort and remain covered by the global customer-image retention
     policy;
   - the public Next.js `/upload/[capability]` route stays outside authenticated
     app layout/session requirements and uses no-referrer handling;
   - the Flutter QR screen must use backend `expiresAt/serverTime` for countdown,
     show no timer before a valid session exists, derive QR size from available
     viewport space and surface safe retry/cancel UI for create failures;
   - mobile-upload diagnostics may include endpoint path, HTTP status, safe
     canonical error code, state transition and duration only. They must not log
     authorization headers, device access/refresh tokens, capability values,
     full QR URLs, signed storage URLs or image bytes. Device-session
     diagnostics may report only safe state such as refresh credential
     availability and restoration success/failure codes;
   - KIOSK-4C does not introduce Product Catalog, QR result continuation,
     Redis/BullMQ, billing or API Gateway.

   KIOSK-6A adds SaaS-controlled runtime configuration for paired kiosks:

   - superadmin configuration APIs are
     `GET /api/v1/admin/kiosks/:deviceId/configuration` and
     `PUT /api/v1/admin/kiosks/:deviceId/configuration`;
   - admin configuration routes require platform `kiosks.configure`
     permission, which is currently granted only to `SELFX_SUPER_ADMIN`;
   - device configuration reads use `GET /api/v1/kiosk/configuration` and
     require an active kiosk device access token;
   - `GET /api/v1/kiosk/session/me` and `POST /api/v1/kiosk/heartbeat`
     include only `latestConfigurationVersion` for discovery. They do not send
     the full configuration body;
   - configuration is persisted per kiosk device and every admin update
     increments a monotonic per-device version. The bundled default
     configuration is version `1`;
   - configuration includes idle presentation mode, slide duration, text/CTA,
     ordered presentation image/video references, capture countdown, capture
     sound settings, guidance-audio flag, enabled garment intents and session
     idle timeout;
   - default customer-session idle timeout is 120 seconds in the Flutter fallback,
     API fallback and database default. Saved configuration is preserved. The
     Flutter app-level guard shows a modal warning during the final 30 seconds,
     computes remaining time from the idle deadline, consumes the resuming touch
     and cancels warning/expiry timers on reset, session end or disposal;
   - the bundled SelfX default video is the version `1` local/offline
     presentation for newly connected kiosks until a Store-assigned kiosk has a
     Store-managed presentation playlist;
   - Flutter loads the last valid non-secret cached configuration before remote
     sync and atomically activates a newer configuration only after presentation
     assets are valid and locally available;
   - if offline, Flutter continues with the last valid cache, or the bundled
     SelfX defaults if no cache exists;
   - remote presentation image references must be HTTPS and must not target
     local/internal hosts or unsafe URL schemes;
   - SaaS presentation image/video uploads use the SelfX object-storage presign
     flow, persist an object key plus content metadata on the kiosk
     configuration asset and expose short-lived signed read URLs through the
     kiosk runtime configuration;
   - uploaded presentation videos are limited to one minute, and Store/kiosk
     playlist updates validate bounded video and wallpaper slot counts;
   - Flutter caches downloaded presentation media by stable asset identity,
     reuses unchanged media across configuration versions and downloads new
     media only when a replacement video or wallpaper is referenced;
   - camera preference remains local device configuration until certified kiosk
     hardware provides stable cross-platform camera identifiers.

---

29. Kiosk Privacy and Offline Behavior
    Each customer kiosk session is ephemeral and isolated.
    When the customer finishes or the session expires, the next customer must not see:
    previous customer photo
    previous Try-On result
    selected garments
    QR token
    customer account information
    Customer images should not accumulate permanently on kiosk storage.
    Non-sensitive content such as catalog metadata, thumbnails, branding, and configuration may be cached.
    If internet is unavailable, the kiosk may provide graceful cached browsing, but new AI generation requires live SelfX connectivity.

---

30. Kiosk QR and Commerce Boundary
    The kiosk does not perform checkout or customer payment in the initial product.
    The kiosk supports:
    Try-On
    product selection
    product details
    product price/variants when supplied by merchant catalog
    QR handoff
    QR codes should contain an opaque, short-lived SelfX handoff token rather than customer data or raw image URLs.
    The QR may continue to product details and the organization's approved product destination.
    The merchant handles checkout/payment.

---

31. Product and Commerce Domain
    All product sources normalize into the common SelfX product domain. The
    initial verticals are `GARMENT` and `JEWELLERY`.
    "Store product", "site product" and "catalog product" refer to the same
    canonical SelfX product concept whether the record is SelfX-native,
    synchronized from the Shopify integration, synchronized from a future
    WooCommerce integration, or created through a future approved API. CORE
    VTO-1.2 only defines these source semantics for Try-On policy resolution;
    it does not implement catalog persistence or commerce synchronization.
    Possible sources include:
    SelfX dashboard
    Shopify
    WooCommerce
    Public/approved APIs
    future integrations
    For imported ecommerce products, the external commerce platform remains authoritative for commerce-related information such as:
    price
    sale price
    SKU
    variants
    availability
    inventory
    product URL
    product status
    SelfX stores the normalized representation required for VTO and mapping.
    Commerce integration synchronization is one-way from Shopify/WooCommerce
    into SelfX. Integration credentials do not grant SelfX permission to edit
    commerce products, inventory, prices, orders, customers, checkout, or site
    settings. Commerce-owned snapshot fields may be refreshed or archived in
    SelfX, while SelfX-owned VTO eligibility and garment configuration are not
    writable through catalog synchronization.
    SelfX is not initially a full POS, inventory, checkout, order, tax, or shipping system.

    Garment product categories are catalog-facing sorting/filtering semantics
    and may feed provider-neutral garment policy resolution. Jewellery products
    require `jewelleryType` (`RING`, `BRACELET`, `NECKLACE`, `EARRING`) because
    the type selects the jewellery capture guidance and future Perfect Corp
    provider route. Jewellery type is explicit Store/admin configuration, not
    authoritative provider-side image classification.

    Store catalog independence:
    SelfX must support Stores whose product systems live outside SelfX,
    including custom applications and future Shopify/WooCommerce integrations.
    Platform kiosks registered under SelfX may use the platform SelfX catalog.
    A kiosk assigned to a Store uses that Store's catalog context and may pass
    optional product reference metadata with each Try-On run. Public API clients
    may also pass optional product reference metadata. This avoids forcing a
    tight coupling to SelfX catalog IDs while still preserving usage, support
    and reporting traceability.

    Store Try-On capabilities:
    Store settings must expose provider-neutral business capabilities for
    `GARMENT_TRY_ON` and `JEWELLERY_TRY_ON`. At least one capability must remain
    enabled. Kiosk runtime configuration inherits the Store capability list and
    must not allow a kiosk-local override for whether the Store offers garment
    or jewellery Try-On. Captured garment preview can only be effective when
    `GARMENT_TRY_ON` is enabled.

    Catalog refresh signaling:
    Product managers may request a cache-bypassing refresh independently for
    the garment or jewellery catalog. The backend must resolve the target
    devices server-side. Store requests target only active kiosks whose
    `organizationId` is that Store tenant. Platform requests target active
    platform-owned kiosks plus Store kiosks that do not have an active Store
    catalog for the selected vertical and therefore consume the platform
    fallback. The request advances each target device's monotonic discovery
    version and writes an attributable audit record. Online kiosks discover the
    change through heartbeat and fetch a fresh snapshot; offline kiosks retain
    their last valid cache and refresh after reconnecting. The action does not
    push image bytes through the admin request or weaken kiosk device auth.

---

32. Shopify Integration
    SelfX should provide an installable Shopify app.
    The storefront Try-On experience should use supported Shopify extension mechanisms such as a Theme App Extension.
    Catalog integration should use:
    Initial sync + incremental webhooks + periodic reconciliation
    The initial read-only connector uses Shopify's versioned GraphQL Admin API,
    product/variant cursor pagination and product-read access. It normalizes
    Shopify records into the shared SelfX catalog sync contract and submits
    bounded full-snapshot batches. The connector sends a distinct finalization
    request only after every Shopify page was submitted; incomplete snapshots
    must not archive mappings that were not seen yet.
    Shopify Admin tokens remain server-side and must not be exposed through a
    storefront extension or browser bundle. The install flow uses a short-lived,
    single-use OAuth state, validates Shopify callback HMAC, requests only
    `read_products`, and encrypts expiring offline access/refresh credentials at
    rest. Access tokens are refreshed before catalog sync when near expiry.
    The managed Shopify app connection path must separate Shopify installation
    authentication from SelfX Store approval. After Shopify authenticates the
    shop, the Shopify app server creates a ten-minute link session with the
    canonical shop domain and stable Shopify Shop GID. SelfX persists only the
    link-token hash. A signed-in SelfX user with `integrations.manage` approves
    one active Store, and the Shopify app server redeems the session exactly once
    for a Store-scoped SelfX credential limited to `catalog:sync`. The service
    credential used to create/redeem sessions and the redeemed integration token
    remain server-only. One Shopify account may be linked to only one SelfX Store,
    and one active Shopify integration may belong to a Store at a time.
    Signed product create/update/delete webhooks and app-uninstall handling are
    implemented at `/api/v1/integrations/shopify/webhooks`. SelfX verifies the
    HMAC against the exact raw body before trusting headers or payload, records
    Shopify webhook IDs for retry-safe processing and reads the complete current
    product through the read-only Admin API before incremental normalization.
    Product deletion archives only SelfX's local reference. App uninstall
    disconnects the integration, removes provider credentials, revokes plugin
    credentials and archives imported local catalog references. Scheduled
    reconciliation remains a separate implementation step. The Shopify app has
    a dedicated privacy-webhook ingress that authenticates Shopify before
    forwarding the exact signed body to this central endpoint for independent
    HMAC verification. `customers/data_request` and `customers/redact` are
    handled idempotently. Because SelfX does not currently associate Shopify
    customer or order identifiers with Try-On records, these events store only
    delivery metadata and the `NO_CUSTOMER_DATA_STORED` outcome, never the
    customer payload. `shop/redact` removes Shopify credentials, link and
    storefront sessions, imported catalog records, private storefront Try-On
    assets and Shopify identifiers from retained usage records. The independent
    SelfX Store, owner memberships, plan, kiosks and aggregate billing/usage
    history remain; only minimal redaction audit evidence is retained.
    Active imported products with an image default to Try-On enabled so merchants
    do not need to enable every import manually. Sync must preserve an existing
    Store eligibility choice. Imported source category names are retained for
    customer-safe checks; clearly non-clothing categories return a friendly
    message asking the customer/store to confirm the item is a garment before
    Try-On. Products still require a usable image and supported SelfX product type.
    SelfX adds the Try-On experience.
    Shopify retains:
    Add to Cart
    checkout
    payment
    tax
    shipping
    orders

---

33. WooCommerce Integration
    SelfX should provide a dedicated WooCommerce/WordPress plugin connected to the central SelfX backend.
    Catalog synchronization should use:
    Initial sync + signed webhook updates + periodic reconciliation
    The plugin must not independently implement AI/provider business logic.
    WooCommerce retains its normal cart, checkout, payment gateways, taxes, shipping, and order flow.

---

34. Public API
    The Public API is the first major commercial expansion after kiosk functionality.
    Initial Public API capabilities should focus on:
    upload authorization
    Try-On creation
    Try-On status/result
    product/garment references where required
    usage
    webhooks
    The Public API must be a deliberately governed subset of SelfX rather than exposing internal administration.
    The architecture must support separate sandbox/test and production credentials.
    Asynchronous result delivery should support signed webhooks with stable event IDs and retry-safe semantics.

---

35. Customer Mobile Commerce
    The SelfX mobile app may display:
    product details
    product images
    price
    variants
    Try It On
    generated result
    merchant purchase link
    When the customer wants to purchase, the initial flow sends them to the organization's existing commerce destination.
    Native SelfX customer checkout/payment is intentionally deferred.

---

36. SaaS Billing and Entitlements
    Organization-to-SelfX SaaS billing is separate from customer-to-merchant garment payment.
    SelfX owns:
    subscription state
    plan/contract terms
    entitlements
    usage limits
    trial rules
    grace/suspension rules
    Payment providers such as Stripe or Razorpay are adapters, not the sole authorization source.
    The architecture must support:
    fixed subscriptions
    subscription + included usage
    overage/usage models
    manual invoice
    custom enterprise contracts
    Application access must be entitlement-based rather than hard-coded solely against plan names.

---

37. Usage Metering
    SelfX must keep an authoritative usage ledger.
    Operational provider attempts and customer billable usage are separate concepts.
    Example:
    One Try-On may require two provider attempts due to a retry but still count as one customer billable generation.
    Usage recording must be idempotent.
    Quotas should be checked/reserved before expensive provider execution.
    Real paid AI provider execution must not be enabled before at least a minimal entitlement/quota decision point exists.
    An initial development/internal entitlement implementation is acceptable, but it must preserve the architecture for atomic reservation before paid provider execution.
    Trials must support both time and generation limits.
    Usage may be aggregated for dashboards and billing, but detailed usage events remain the authoritative audit trail.

---

38. Infrastructure Strategy
    Initial hosting should be Railway-first where practical while remaining cloud-portable.
    Initial production components:
    Next.js web service
    NestJS API service
    worker service
    managed PostgreSQL
    managed Redis
    Cloudflare R2
    Maintain isolated:
    local development
    staging
    production
    These environments must not share production databases, secrets, Redis, or sensitive data.
    API and workers must scale independently.
    Do not introduce Kubernetes or large-scale microservice infrastructure for MVP without demonstrated need.

---

39. CI/CD and Deployment
    The deployment pipeline should eventually include:
    Install → lint → typecheck → unit tests → integration tests → API contract checks → migration validation → build → deploy → Prisma migration deploy → health/readiness verification
    Railway deployment healthchecks may remain pointed at `/health` while a new
    `/ready` probe is being deployed and production-verified. Switching a
    platform deployment healthcheck from liveness to readiness is an explicit
    operational decision after readiness succeeds against the target production
    PostgreSQL instance. The Railway API service must bind to `0.0.0.0` on
    Railway `PORT`; `API_PORT` is only the local SelfX override/fallback before
    the final `3001` development default.
    Railway `@selfx/web` builds must use `npm run build:web` rather than
    directly invoking `npm run build --workspace=@selfx/web`, because a direct
    workspace build bypasses Turborepo's internal-package ordering and can fail
    to resolve compiled packages such as `@selfx/shared` on a clean checkout.
    The web Railway Start Command remains `npm run start --workspace=@selfx/web`;
    frontend deployment remains pending until the Railway clean build succeeds.
    Railway production web deployments must set server-only
    `SELFX_API_UPSTREAM_URL` to the deployed SelfX API origin and remove
    browser-public API host overrides such as `NEXT_PUBLIC_API_URL` and
    `NEXT_PUBLIC_SELFX_API_BASE_URL` so browser requests use same-origin
    `/api/v1/*` paths. Once the web proxy is active, production auth cookies
    should use `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax` and unset
    `COOKIE_DOMAIN`, while backend `CORS_ORIGINS` remains the exact trusted web
    origin. Operators should not switch cookie SameSite back to lax until
    deployed browser Network verification proves login and refresh use the web
    origin and no request falls back to localhost or direct API-host browser
    traffic.
    Database migrations are part of the release lifecycle.
    Production schema changes must not depend on manual database editing.
    Application releases should be rollback-capable.
    Schema migrations should use backward-compatible staged approaches where practical.
    Early engineering safeguards are not deferred to final production hardening.
    Relevant early phases must include lint, typecheck, build validation, migration validation when migrations exist, secrets discipline, request/correlation IDs when API work begins, basic structured logging, rate limiting for sensitive endpoints, tenant isolation tests, basic health/readiness, and security-aware error handling.

---

40. Secrets and Environment Configuration
    Secrets must never be committed to source code or exposed to clients.
    Server-side secrets include:
    database credentials
    JWT/session secrets
    FASHN/Google credentials
    R2 credentials
    Shopify tokens/secrets
    WooCommerce credentials
    billing-provider secrets
    OTP/email service credentials
    Sensitive recoverable integration credentials must be encrypted at rest.

---

41. Security Requirements
    SelfX must require HTTPS/TLS outside local development.
    External inputs must be validated.
    Uploads must enforce appropriate:
    file size
    allowed format
    actual file type/signature
    image constraints
    Authentication/OTP/Public API/Try-On endpoints require suitable rate limiting and abuse controls.
    Logs must never intentionally contain:
    passwords
    OTPs
    bearer tokens
    refresh tokens
    API secrets
    provider secrets
    full sensitive customer image contents
    Security-sensitive operations must generate audit events.

---

42. Observability
    Production services should use structured logs rather than relying only on unstructured console output.
    Every request should have a request/correlation ID.
    Try-On processing should be traceable through identifiers such as:
    request ID
    Try-On ID
    provider attempt ID
    job ID
    organization ID
    store ID
    channel
    Operational metrics should include:
    API latency/error rate
    queue depth and wait time
    worker throughput
    Try-On completion/failure rates
    provider latency/failures
    provider capacity
    PostgreSQL health
    Redis health
    storage health
    Central error monitoring should cover major applications.
    Alerts should focus on actionable degradation rather than every isolated user error.
    Audit logs and operational/debug logs are separate concerns.
    The audit foundation must be introduced incrementally when the first auditable actions appear.
    It must be available early enough for authentication/security actions, organization/staff changes, role/store-scope changes, kiosk pairing/unpairing, API key lifecycle, impersonation, and sensitive administrative actions.
    Organization onboarding audit events should include organization registration submitted, review started, information requested, application approved, application rejected, organization activated, organization suspended, and activation requirement override/manual confirmation where applicable.
    Platform approval audit events must preserve the actual SelfX platform actor, even when the action affects a merchant organization or an intended initial owner.
    The full support/admin experience may remain a later phase.

---

43. Reliability Standards
    External dependencies must always be treated as unreliable.
    External calls require explicit timeouts.
    Retryable operations use bounded retry policies with exponential backoff and jitter.
    Permanent validation/content errors must not be retried indefinitely.
    Workers must support graceful shutdown and idempotent processing.
    PostgreSQL is the durable source of truth for important workflow state.
    PostgreSQL is also the current required core dependency for API readiness.
    A PostgreSQL outage should make `/ready` unavailable with HTTP 503 while
    keeping `/health` available if the application process is still alive.
    Provider failure must degrade the Try-On capability rather than crash unrelated SelfX features.
    Backup and restore procedures must be tested periodically.

---

44. Testing Strategy
    SelfX requires:
    unit tests
    integration tests
    end-to-end tests
    API contract tests
    migration tests
    targeted load tests
    Mandatory security testing includes tenant and store isolation.
    Provider adapters should normally use mocks/stubs in CI so tests do not consume paid AI credits.
    A small controlled real-provider smoke suite may be run intentionally.
    Kiosk testing must cover:
    pairing
    token/session renewal
    unpairing
    customer-session cleanup
    connectivity failure
    Try-On recovery
    QR handoff
    Usage and billing tests must verify duplicate callbacks/retries cannot double-count usage.

---

45. Performance and Scalability Standards
    Known scalability problems must be prevented from the beginning:
    unbounded list endpoints
    N+1 queries
    full tenant scans
    unnecessary large payloads
    blocking AI requests
    oversized queue payloads
    Load testing should separately simulate:
    API request creation
    queue throughput
    provider limits
    large catalog/tenant datasets
    large Try-On history
    usage and audit history
    The architecture should support future growth toward thousands of organizations/stores/kiosks and millions of Try-Ons per month without requiring a complete rewrite.
    Scaling must still be based on measured demand rather than speculative infrastructure.

---

46. Engineering Standards
    Use TypeScript strictness wherever practical.
    Do not use `any` to bypass important application contracts without justification.
    Use consistent:
    linting
    formatting
    type checking
    tests
    CI validation
    New dependencies are allowed when they solve a real need.
    Avoid duplicate libraries for the same concern.
    Important architecture decisions must not be silently changed by Codex or developers.

---

47. Architecture Guardrails
    Unless explicitly approved, do not:
    call AI providers directly from clients
    expose provider or integration credentials to clients
    duplicate backend business logic across client platforms
    rely on frontend-only tenant authorization
    return unbounded collections
    store customer images directly in Redis job payloads
    use Redis as permanent business storage
    expose Prisma models as public API contracts
    model users as belonging to exactly one organization
    model staff as belonging to exactly one store
    expose unrestricted customer media URLs
    turn SelfX into a full POS/inventory/checkout system
    introduce microservices without a demonstrated reason
    bypass tracked database migrations

---

48. Implementation Change Discipline
    Before implementing a feature, identify:
    affected requirement
    affected modules
    authorization/tenant impact
    API impact
    database impact
    migration requirement
    queue/provider impact where applicable
    privacy/security impact
    tests required
    Database changes require explicit tracked migrations.
    API changes require explicit DTO/OpenAPI compatibility review.
    AI changes must keep provider-specific behavior inside adapters where possible.
    UI changes must follow the SelfX design system.
    If documentation conflicts or a major requirement is unclear, stop and obtain a product/architecture decision rather than silently inventing behavior.

---

49. Intentionally Deferred Decisions
    The following are intentionally deferred until their implementation phase:
    Infrastructure
    exact long-term cloud provider after Railway
    exact managed Redis provider
    exact autoscaling thresholds
    final domain/subdomain structure
    Kiosk
    Android vs Windows production hardware
    OS-specific fleet/update management
    Real-time
    polling-only MVP vs SSE/WebSockets
    Authentication
    exact access-token TTL
    exact refresh-session TTL
    OTP expiration/attempt limits
    MFA rollout timing
    Public API
    final public API hostname
    exact rate limits
    full sandbox timing
    Billing
    Stripe vs Razorpay vs another processor
    exact pricing
    exact trial limits
    exact plan allowances
    Storage
    final bucket/object-key convention
    exact signed-URL lifetime
    AI
    exact provider concurrency values
    Google fallback activation timing
    final generation-profile configuration
    future routing weights
    These values should be configurable instead of hard-coded as assumptions.

---

50. Approved Technical Baseline
    The approved baseline is:
    Repository: single product monorepo
    Package manager: npm + npm workspaces
    Task runner: Turborepo
    Runtime: Node.js 24 LTS
    Web: Next.js + React + TypeScript + App Router
    UI: shadcn/ui primary + SelfX design system in `@selfx/ui`; Tailwind utility/layout support; Mantine only by explicit request
    Backend: NestJS + Fastify + TypeScript
    Architecture: modular monolith + independently scalable workers
    Database: PostgreSQL
    ORM: Prisma
    Migrations: tracked Prisma migration history
    Tenancy: shared DB/shared schema with organization/store scoping
    API: REST + JSON + `/api/v1` + OpenAPI/Swagger
    Pagination: default page size 25, standard max 100, bounded server-side maximums
    Idempotency: scoped keys + request fingerprints for retry-sensitive mutations
    Authentication: short-lived JWT access + revocable rotating sessions
    Passwords: Argon2id
    Customer auth: anonymous + email OTP + phone OTP + Google + Apple
    Authorization: predefined organization/store roles + scopes, with separate SelfX platform roles
    Organization onboarding: registration/application review is separate from platform-approved activation
    Public API: scoped hashed API keys
    AI: provider-neutral router/adapters
    Initial AI: FASHN v1.6
    Provider behavior: one active provider attempt per Try-On; controlled fallback/spillover
    Queue: BullMQ
    Redis: managed Redis
    Storage: S3-compatible abstraction; Cloudflare R2 initially
    Media: private, signed access, 7-day customer-image/result retention
    Kiosk: Flutter + pairing + device auth + QR handoff
    Mobile: separate Flutter customer application
    Shopify: installable app + storefront extension + catalog sync
    WooCommerce: dedicated plugin + catalog sync
    Customer checkout: merchant-owned initially
    SaaS billing: SelfX-owned subscription/entitlement/usage layer
    Hosting: Railway-first, cloud-portable
    Environments: development + staging + production
    Observability: structured logs + correlation IDs + metrics + audits
    Testing: unit + integration + E2E + contract + migration + load testing

---

51. Status
    Technical Requirements & System Design v1.0 — APPROVED BASELINE
    This document is sufficient to guide the remaining design documents.
    Application implementation should not begin until the database schema and implementation plan have been completed and approved.
# Mobile checkout extension (2026-10-29)

Customer Mobile Dynamic QR cancellation (2026-10-30): an authenticated customer
may cancel only their own pending DQR purchase. The API verifies status first,
then calls PhonePe's documented `/v3/charge/{merchantId}/{transactionId}/cancel`
using the encrypted, pinned account snapshot and the approved transport. Only
provider `SUCCESS` records `CANCELLED` and releases new-purchase admission.
Provider-completed payments retain exactly-once credit settlement; ambiguous
responses keep the payment unresolved. Concurrent callbacks and cancellation
serialize purchase state through the customer lock. Legacy Standard Checkout
snapshots are not sent to the DQR cancel endpoint.

The approved CUSTOMER-MOBILE-18 update uses the existing server-side PhonePe v3 Dynamic QR adapter for new mobile purchases, with a separate encrypted platform account and `SELFX_MOBILE_PHONEPE_ENABLED` execution gate. Its merchant ID, Salt Index, Salt Key, optional provider/store reference and confirmed production endpoint stay on the API. The API creates a short-lived order-specific UPI URI, validates transaction and exact amount, verifies signed callbacks by querying PhonePe status, and grants credits once. The customer client may show installed UPI apps and share the short-lived URI/QR, but cannot claim payment success. Existing in-flight OAuth checkout snapshots remain verifiable during migration.

Customer Mobile Plans use a separate encrypted platform PhonePe OAuth connection and PhonePe Standard Checkout. The API creates orders and snapshots plan price, credits, billing period and encrypted connection; the customer client receives only the hosted checkout URL and purchase status. The client cannot assert payment success. The backend queries PhonePe order status, checks amount and provider order identity, and grants credits atomically once. Pending orders are reconciled by the API. Production checkout requires `SELFX_MOBILE_PHONEPE_ENABLED=true`, a production account and an enabled Mobile Payments setting; sandbox payments cannot grant customer credits. Paid grants are reserved per Try-On and settled on saved results or released on failure. Store-sponsored runs never spend personal credits.

### Shared merchant plan selection (2026-11-26)

Use the central StoreSubscription and credit ledger for all merchant channels. Serialize plan requests on the Store and subscription; scope request keys to authenticated actor/credential and operation, verify request fingerprints, freeze accepted terms and retain replay keys for 30 days. Native agreement identities, billing-cycle identities and ledger grant identities remain durable. Only verified Shopify/PhonePe provider results may activate paid access. Shopify preparation permits one pending request and resumes saved approval URLs; interrupted creates are reconciled through the exact server-owned return URL before another approval is issued. Unknown payment outcomes remain pending rather than being retried as new orders.

SelfX-owned PhonePe credentials are snapshotted encrypted from MobilePaymentConnection and gated separately with SELFX_STORE_PHONEPE_ENABLED. INR fixed plans use a verified purchase; INR usage-only plans record accepted usage terms and settle completed cycles. Each new PhonePe cycle retains its originating purchase, rate and account snapshot. Existing manual cycles are never imported into PhonePe bills. Finalization locks the subscription/cycle, waits for accepted runs to finish and prevents late admission to invoiced cycles. Unpaid completed usage blocks new generation across channels. Billing reads remain available to settle debt. Store payment permission, Store containment and impersonation restrictions protect financial mutations. Migrate first, then deploy matching services; deployment does not itself authorize live charges.

### Shopify review recovery (2026-11-26)
Uninstall revokes credentials, cancels Shopify agreements and archives catalog snapshots under the Store lock while retaining non-secret shop ownership. Delayed uninstall events cannot revoke newer approvals. Reset source freshness to allow unchanged products to import again. Approval redemption uses a durable single-writer claim. Missing native subscription records require a successful current-installation query before retirement; uncertain reads remain blocking. Old cancelled-installation usage stays recorded for financial review.

Embedded routes with their own error boundary must forward Shopify SDK response headers with `boundary.headers` and delegate route error responses to `boundary.error`. Shopify billing navigation can intentionally throw HTTP 401 with `X-Shopify-API-Request-Failure-Reauthorize-Url`; preserve that response so App Bridge opens the native approval screen. Do not treat this navigation response as a failed payment or create another subscription to recover it.

Switching live/test billing settings does not convert existing native approvals. Verified CANCELLED, DECLINED and EXPIRED states must reconcile across that change without granting access or credits. ACTIVE, ACCEPTED, PENDING and FROZEN states remain subject to the configured mode check. A billing verification failure with an unapproved native agreement offers authenticated navigation to the saved, host-validated Shopify approval URL so the merchant can decline it. Keep this separate from active/scheduled subscription cancellation and never locally discard an unresolved provider agreement merely to permit a replacement.

Initial Shopify linking/reconnection may recover once from a typed native Admin API HTTP 401 during the first shop-identity read. Delete only the SDK authentication session matching its authenticated ID, shop and rejected token; retain a concurrently refreshed session and all Store records. Reauthenticate the same request through the Shopify SDK, require the same shop, and repeat the initial link operation once with the fresh credential. Preserve SDK authentication response headers and redirects in both embedded POST and navigation entry points. Do not use this recovery to replay billing writes or bypass failed merchant authentication.

Create billing approvals with a Shopify admin return URL derived from the authenticated shop and configured app client ID. Returning directly to a bare app-host callback without shop/host context cannot authenticate an embedded app reliably. The authenticated callback continues to verify native subscription state and terms server-side before returning to Plans; URL agreement/charge IDs never grant access. Interrupted-creation recovery accepts exact server-generated admin return URLs and the historic app-host format for the same agreement.


### STORE-CREDITS-2 — Purchase and usage authority (2026-11-26)

Use explicit purchaseKind on ShopifyBillingAgreement and StorePlanPurchase to distinguish CREDIT_PACK, PAYG and historical contracts. CREDIT_LIMITED monthlyPriceCents remains the compatibility storage/API field for the one-time pack total; customer UI labels it as a one-time price. New Shopify packs use appPurchaseOneTimeCreate and native AppPurchaseOneTime verification, never appSubscriptionCreate. Store-scoped request locks prevent duplicate creation; the deterministic purchase name includes the durable agreement ID for recovery of lost responses. Uncertain recovery blocks a replacement charge. Native amount, currency, identity, test flag and frozen terms are verified before a unique purchase receipt grants credits. PAID receipts are durable and cannot mint a second grant. PAYG uses usage-only subscriptions and verified native activation rather than a locally invented future effective date.

StoreSubscription metadata retains the frozen creditPackTerms/prepaidProfileTerms and independent paygPlanTerms/paygEnabled authority. Each newly purchased pack updates its configured feature/channel/location/kiosk profile without disabling approved usage billing. StoreCreditReservation reserves shared available credits under the subscription lock before provider execution; each run has a unique tenant-bound reservation. Successful result persistence consumes the reservation exactly once in CreditLedgerEntry. Failed runs release it; expired unattached reservations can be reclaimed. Prepaid runs never reserve a Shopify usage cap or create a usage charge. Remaining permitted usage uses the approved rate/cap and existing successful-generation settlement. PhonePe checkout and historical usage bills retain exact accepted account snapshots and amount verification. Existing personal mobile wallets are separate.

Migration 20261126030000_store_credit_packs preserves all ledger quantities, marks historical contracts separately and removes monthly expiry from existing active fixed-credit profiles. Authenticated Shopify reconciliation retires old monthly credit subscriptions through native cancellation and verifies the result. New checkout is blocked while a legacy recurring credit agreement remains active. No production charge is cancelled by the SQL migration.

### LIVE-TRY-ON-WEB-PILOT — Internal browser integration

The first iKawn integration is an authenticated internal Live Try-On Lab under
`/app/try-on-lab/live` and `/api/v1/try-on-lab/live`. It remains behind
`TRYON_LAB_ENABLED=true` and SelfX staff authentication. The SelfX API creates
iKawn sessions with `IKAWN_API_KEY`; the key is never sent to browser code. The
browser uses iKawn's hosted SDK and receives only the scoped session response.
Requests use an idempotency key and session responses use
`Cache-Control: no-store`.

Platform Settings controls the lab session countdown. The default is 30 seconds;
allowed values are 10–120 seconds, with 20, 30 and 60 second presets. The web
client opens a local camera preview on page entry and starts the countdown when
the processed provider stream is available. It disconnects the session at
expiry. This is a lab client limit and does not change iKawn account
quotas or enforce production usage limits.
The browser prefers an uncropped native 16:9 HD camera mode. If the camera or
provider returns another ratio, the full video remains visible in the
rectangular preview without stretching or cropping.

The lab records only the processed remote video stream in browser memory using
`MediaRecorder`. The user may download the WebM file after ending the session.
The recording is not uploaded to SelfX, persisted in browser storage or saved
by the SelfX API. Unsupported browser recording displays an unavailable state.
Customer-facing live recording and production plan usage accounting require a
separate approved product and privacy design. The Android kiosk pilot below is
an explicit live-session exception to KIOSK-2A's local capture-analysis rule.

### LIVE-TRY-ON-KIOSK-PILOT — Android session path

Plan feature keys `GARMENT_TRY_ON`, `JEWELLERY_TRY_ON`, `FUNNY_IMAGES` and
`LIVE_TRY_ON` independently determine Store kiosk module eligibility. Kiosk
rental and management no longer grant the first two modules implicitly. An
additive migration grants both new keys to existing kiosk plans and subscription
snapshots that previously relied on rental or management.
The kiosk Try-On generation endpoint also checks the requested Garment or
Jewellery module against the active plan and the Store's selected modules.

Store plan entitlement and the Store's selection of one or two kiosk modules
both gate Live Try-On. The device-authenticated SelfX API checks the assigned
Store and selected garment before minting a scoped provider session. The server alone
holds `IKAWN_API_KEY`; the kiosk receives a short-lived session response, not
the API key. The Android kiosk hosts the browser live client in WebView so it
can retain camera selection and the processed preview. The configured Platform Settings duration starts
counting down when the processed stream begins and ends the connection at zero.
The camera itself may open only after the dedicated Live Try-On consent dialog.

The Android WebView records only the processed remote stream locally for
ended-session playback when recording and playback are supported. It also keeps
the last valid processed frame in memory as a fallback and clears temporary
recordings on a new session or exit. Embedded black padding may be removed
only when stable frame measurements confirm it; the remaining picture retains
its proportions. The kiosk does not offer a video download. The WebView logs
stream dimensions and playback state for kiosk diagnostics. The
live screen hides catalog controls until the session ends. A stalled or ended
processed stream stops the session timer and offers a fresh-session retry.
Camera selection and WebView processing require acceptance on certified Android
hardware. Windows retains its existing static
Try-On path for this slice.
### PHOTO-BOOTH-LIBRARY — Shared kiosk preset catalogue (2026-12-22)

Photo Booth presets are shared Platform content, not Store-owned records. The
SelfX API stores category, stable code, customer-facing name, optional short
description, private generation instructions for Funny Images/Background Change,
validated local frame settings for Photo Frames, thumbnail storage key, status,
display order, version and actor IDs. Only published presets are returned to
device-authenticated kiosks. The kiosk never receives generation instructions
or provider credentials. Generation resolves the published category/code on the
server and applies the stored instructions or frame settings there.
The authenticated Funny Image Lab uses the same published catalogue for its
category dropdowns and resolves selected codes server-side before generation.

Platform permissions `PHOTO_BOOTH_PRESETS_VIEW` and
`PHOTO_BOOTH_PRESETS_MANAGE` protect the shared library. Admin thumbnail uploads
are validated, normalized and stored in SelfX object storage. Default presets
are synchronized from the full current catalogue and its thumbnails. The
Android APK bundles 12 or more presets per category for offline fallback; the
remaining defaults and future additions are delivered by the published online
catalogue. Kiosks download and cache published thumbnails locally. Store module
and plan checks still gate Photo Booth use.
The device catalogue also returns hidden bundled preset codes. Kiosks cache those
codes and exclude matching APK defaults after a successful sync, including while
offline. Deleting a custom preset removes its record and thumbnail; deleting a
bundled default retains an archived record so a later default sync cannot restore
it. A kiosk that has never synced still uses its bundled defaults.

\n
