## Document Evolution

### SHARED-BRANDING — Store header and catalog image loading (2026-12-15)

Shared branding, Store header and catalog image loading are implemented together across backend, dashboard and mobile. Check logo normalization, permission boundaries, multipart uploads, fallback rendering, image-cache identity and prior product-model behavior. Native app sharing requires device checks; no deployment or Git push is included. See `CUSTOMER-MOBILE-BRANDING.md`.

### CUSTOMER-DISCOVERY — Shared product Try-On controls (2026-12-14)

The approved mobile details correction is implemented using the existing sample-product screen as the shared layout. Restore Store models/upload controls, filtered swipe/arrow browsing, model compatibility and safe generation/upload handoff. Verify existing demo behavior, late responses, unavailable targets, following, additional pages and personal-credit preparation. No API or migration change is required. See `CUSTOMER-MOBILE-PRODUCT-DETAILS.md`.

### CUSTOMER-DISCOVERY — Eligible product cards (2026-12-14)

Implement eligible-only discovery with shared detail/favourite/launch checks and reference-style card actions. Verify disabled products, imported categories, media ownership, full cursor pages, global sample fallback and normal/narrow RTL layouts. See `CUSTOMER-MOBILE-ELIGIBLE-CARDS.md`.

### CUSTOMER-DISCOVERY-4 — Launch alerts implemented (2026-12-13)

Stage four implements explicit announcement, durable opt-in follower fanout, inbox/push queue reuse and safe mobile navigation. All 120 migrations are applied to the local selfx database. Target deployment, mobile distribution and real-device delivery verification remain release work; no real notifications were sent. See `CUSTOMER-MOBILE-DISCOVERY-4.md`.

### CUSTOMER-DISCOVERY-3 — Actions implemented (2026-12-13)

Persistent following and globally browsable favourite eligibility/state are
implemented. Shared personal/Store billing and account deletion were verified
with simulated providers and disposable PostgreSQL. Apply the follow migration
before API release; mobile distribution is separate. Stage four implements
explicit launch notifications. See `CUSTOMER-MOBILE-DISCOVERY-3.md`.

### CUSTOMER-DISCOVERY-2 — Browsing implemented (2026-12-13)

Customer discovery APIs and mobile feed/product/Store pages are implemented and
locally verified. Preserve existing QR sponsorship and shared generation logic.
Stage three completes favourite eligibility/synchronization and persistent
following; stage four adds launch notifications. See
`CUSTOMER-MOBILE-DISCOVERY-2.md` for checks, known older test failures and rollout.

### CUSTOMER-DISCOVERY-1 — Catalog audit and rules (2026-12-13)

Stage one is the catalog source audit and agreed rules in `CUSTOMER-MOBILE-
DISCOVERY-1-CATALOG-RULES.md`. Stage two adds safe customer
discovery/product/Store APIs and browsing screens. Stage three connects actions,
customer-credit Try-On, favourites and following; stage four handles explicit
launches and notifications. Keep shared backend logic and tenant/private-data
boundaries. Do not publish private Storefront drafts or infer Store sponsorship
from browsing.

### CUSTOMER-MOBILE — Email-first authentication (2026-12-13)

Implement the approved email/password and Google customer entry redesign, block
all phone authentication on the server, retain dormant OTP support, and verify
email signup/recovery, Google identity preservation, old-client rejection and
responsive/localized UI. Audit existing account readiness before deployment. API
deployment and app distribution remain separate authorized steps.

### ONLINE-STORE-12 — VASTRAA Theme 5 (2026-12-11)

Add the fifth Juice-based Indian textiles storefront theme with locally served
licensed fonts and original campaign imagery. Reuse the existing homepage
renderer, Store products, collections, pages, navigation and footer. Extend the
private draft API with the theme ID, palette and three uploadable hero images;
preserve HTTPS validation, Store asset ownership and older draft defaults. No
new table or public storefront is introduced.

### ONLINE-STORE-9 — Contact Us next (2026-12-08)

Add Contact Us to the existing Pages list and shared content contract. Reuse
the Store's contact fields, add page-specific optional hours/directions/WhatsApp
and SEO settings, preserve data for older clients, and make header/footer menu
links resolve the visible page. Render it in all five theme shells, then verify
validation, save/read, hidden URLs, menu links and responsive layout. No new
table, public publishing or messaging API.

### ONLINE-STORE-8 — About Us first (2026-12-08)

Implement only About Us as the first Store page. Extend existing content JSON,
strict validation/signing and menu targets, then add its editor and renderer in
all five theme shells. Verify legacy client preservation, uploaded image
ownership, hidden destinations, safe text, ordered/empty sections, SEO and save
feedback. Build/restart the local API, check real save/read with rollback, and
review desktop/mobile layouts. No new migration, generic CMS or other pages.

### ONLINE-STORE-7 — Collections, menus and footer (2026-12-08)

Implement Store-scoped persistence, validation, audit and purge; reuse current
product search, uploads, permissions and shared UI. Activate Collections and
Navigation and wire shared menus/footer and collection browsing into all five
themes. Verify tenancy, unsafe URLs, hidden destinations, stale saves, ordering,
save feedback and responsive layouts. Apply only the additive local migration
and restart the built API. General Pages, full product detail, publishing and
commerce actions remain outside this approved slice.

### ONLINE-STORE-6 — Atelier Studio (2026-12-08)

Add the approved fourth Juice-based theme with relevant original fashion
imagery and locally hosted licensed fonts. Reuse the existing draft, Store
catalog/contact contracts, edit categories and image upload service; validate
the new theme ID and theme-specific visuals. Verify theme selection, saved
settings, image signing/ownership, category/search behavior and older themes.
Build and restart the local API for the expanded request contract. Keep Next
development and production output separate during verification.

### ONLINE-STORE-5 — Juice first theme replacement (2026-12-08)

Replace the first theme renderer with the user-approved Juice design while
keeping its saved identifier and Store APIs. Serve the supplied artwork and
licensed typefaces locally, scope the design CSS, retain real Store products
and contacts, and expose the corresponding theme settings. Verify selection,
save/read validation, image overrides, search, older drafts, and the existing
Vastra/Teal views. Rebuild the API before using the new validated Juice fields.
Review the integrated desktop and mobile layout. Publishing, checkout,
newsletter and product detail remain later work.

### ONLINE-STORE-4 — Vastra Teal hero slides (2026-12-07)

Add a third Store theme with teal and gold styling over the existing Store
Homepage content and catalog. Keep its palette and one-to-five editable hero
slides in the Store scoped draft JSON. Each slide has validated desktop and
optional mobile image, copy, and buttons linking to real Homepage sections.
Provide arrows, dots, and a reduced-motion-aware pause control. Reuse Store asset ownership,
signed image reads, draft versioning and the private Store view. Verify theme
selection, slide switching, validation and Store isolation. Public publishing,
checkout and customer accounts remain later work.

### ONLINE-STORE-3 — Vastra private Homepage theme (2026-12-07)

Add a second, original Indian garments and textiles Homepage renderer. Save the
Store's theme choice, Vastra palette and campaign image slots in the existing
Store scoped draft JSON; keep Frontkit artwork and colors independent. Reuse
the authenticated draft, Store product projection, image upload validation and
Store view route. Verify theme switching, Store isolation and image validation;
review desktop and mobile composition before public release. Product detail,
cart, account, checkout and newsletter flows remain later work.

### ONLINE-STORE-2 — Private Homepage implementation (2026-12-07)

Add the Store-scoped draft table and migration, authenticated GET/PUT API,
dedicated Homepage settings workspace, and private full-page Frontkit Store view.
Verify tenant and impersonation authority, read-only users, native product
selection, stale-version conflicts, audit records, schema/type checks and
responsive preview. Apply the additive migration to the intended database
before running the API. Public routing, publication, product pages, cart,
checkout and payment gateways are later steps.
For the first theme, replace SelfX account navigation with available Store
Homepage anchors, add Store-owned logo/carousel/banner uploads with stable
storage keys and fresh signed preview URLs, and group the editor into Theme,
Header, Hero, Products and Banner controls in a settings menu with forms beside
it inside the Store dashboard shell. Expand Online Store in the main sidebar;
link Visit Online Store and View store to the same full-page private storefront in a new tab, and Products to Homepage product
selection, while keeping Collections, Pages and Navigation disabled until built.
Use Online Store > Settings > General settings for shared Store name, contact
details and regional preferences through the existing Store APIs. Redirect the
former Store Settings page there; keep website display name, theme, branding,
hero and homepage content in separate website-only panels.
Keep saving in a floating bottom-right button for the active settings form.
Verify Store isolation, upload
validation, navigation and the local migration before visual acceptance.

### CUSTOMER-MOBILE-32 — Store barcode experience (2026-12-02)

Deliver the public Store-GARMENT barcode details lookup, mobile detail sheet,
Store-QR-gated Try-On action and My Looks product identity snapshots. Keep
merchant descriptions out of dense catalog rows, but preserve them in product
details. Imported products receive stable Store-sequenced SelfX barcodes while
source barcode aliases remain separate. Catalog sync backfills missing imported
codes without changing assigned codes, including inactive imports. Inactive
products remain resolvable but do not offer Try-On. Apply migration
`20261202000000_customer_tryon_product_snapshots` before running the updated
API; rebuild the customer app after the API is available. Verify with API build,
database migration status, Flutter analysis and a physical barcode/Store-QR flow
check. Do not run tests unless requested.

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

### CONTENT-REPORTS-2 — Mobile reporting phase (2026-11-24)

Implement the agreed mobile action placement, reporting form, API integration
and localization. Verify submission/retry/privacy and responsive layouts with
Flutter analysis/tests, then prepare the Android remediation build. Production
acceptance and Play review require the deployed backend. See `CONTENT-REPORTS-2.md`.

### CONTENT-REPORTS-1 — Application-side reporting (2026-11-23)

User-approved scope: database migration, customer submission API, platform-only
permissions and web review workspace. Verify ownership, authorization, duplicate
and concurrent writes, private media expiry/deletion, Store purge and account
deletion. Deploy migration before API/web. Mobile reporting and the Play Store
resubmission remain subsequent work. See `CONTENT-REPORTS-1.md`.

### Customer signup/reset feedback and code limits (2026-11-15)

The user approves explicit customer account-existence feedback for signup and forgot password, accepting that it reveals registration status. Signup/verification and reset each allow five requests per email per 15 minutes, with a 60-second cooldown and existing IP/guess protections. Rejections return explicit errors and preserve earlier proofs/codes. See docs/CUSTOMER-AUTH-CODE-FEEDBACK.md; this supersedes earlier generic-response requirements for these flows only.

### Public customer account deletion (2026-11-13)

The approved customer-only public deletion page and verified email-code pathway are documented in docs/CUSTOMER-ACCOUNT-DELETION-WEB.md. Reuse existing deletion/anonymization and media cleanup; keep merchant/staff boundaries and mobile reauthentication unchanged. Deletion codes use a separate purpose, durable rate limits and explicit confirmation. Retained-record deadlines require product/privacy confirmation; deployment and public acceptance remain release checks.

### CUSTOM-CREDITS-1 — Rollout (2026-10-29)

Apply migration `20261029040000_custom_credit_plans` after the previous mobile migrations, deploy API and web admin, and rebuild the customer app. Configure and activate the MOBILE custom plan, then verify 1 and 1,000 credit PhonePe purchases, order amount snapshots and exactly-once grants. Verify the Store custom-plan admin API is unavailable and Store Billing has no custom-credit quote. Check that editing the Mobile custom plan does not change regular Mobile Plan prices, Store postpaid prices, completed purchases or existing billing cycles. This supersedes the earlier shared-rate rollout.

### CUSTOMER-MOBILE-17 — Shared price rollout (2026-10-29)

Apply the shared-credit-price migration after the Mobile Plans and mobile payments migrations. Configure the INR unit rate in Mobile Plans before enabling purchases. Verify 1 and 1,000 custom credits, reject 0 and 1,001, confirm server-derived checkout totals, and check that price changes affect future mobile quotes and Store billing cycles without repricing historical purchases or cycles.

### CUSTOMER-MOBILE-15 — Shared demo collection (2026-10-28)

Implement the explicitly approved demo garments/models and reference-inspired mobile Explore/detail flow over the central SelfX Try-On backend. Verify packaged images, auth/Store separation, personal credits, temporary input retention, avatar/model selection and one-off replacement. Coordinate API assets and app release; real-provider staging acceptance remains. See `CUSTOMER-MOBILE-15-DEMO-CATALOG.md`.

The Mobile Plans catalog slice adds separate platform administration and authenticated mobile display. Apply its database migration before deploying the API, then deploy the web admin and rebuild the customer app. Test active-only customer visibility and platform pricing permissions. CUSTOMER-MOBILE-16 adds payment checkout and verified personal credit grants; recurring AutoPay subscriptions remain deferred.

### CUSTOMER-MOBILE-14 — Interests and saved avatar (2026-10-28)

The user authorizes category/avatar setup and persistent saved-photo retention. Validate migration, owner/kind isolation, framing, replacement/deletion, default-photo copying, one-off replacement, setup persistence, localization and rendered screens. Production migration/deployment, lifecycle verification and APK rebuilding remain rollout steps. See `CUSTOMER-MOBILE-14-AVATAR.md`.

### CUSTOMER-MOBILE-13 — Try-On image direction (2026-10-28)

Integrate the approved Try-On-relevant welcome image, preserve the existing entry flow, inspect the rendered result and run focused entry/accessibility regressions. Source 0.11.1+13; APK packaging remains separate. See `CUSTOMER-MOBILE-13-TRYON-COVER.md`.

### CUSTOMER-MOBILE-12 — Google linking and editorial welcome (2026-10-28)

Verify trusted versus ambiguous Google ownership, inactive/conflicting accounts, concurrency and preserved passwords/credits alongside the new rendered welcome cover. Run focused auth/entry regressions, analysis, types and lint. Source 0.11.0+12; APK packaging and production API deployment remain separate. See `CUSTOMER-MOBILE-12-GOOGLE-AUTO-LINK-COVER.md`.

### CUSTOMER-MOBILE-11 — Email/mobile authentication (2026-10-27)

Implement and verify both password identifiers, number-first/email-verified signup, inline policy links, direct/native Google access, secure existing-account linking, concurrent ten-second admission and safe Firebase failure diagnostics. Cover account isolation, collisions, status/recent-auth checks, existing flows and all 20 layouts. Source 0.10.0+11; production setup, delivery acceptance and APK packaging remain rollout steps. See `CUSTOMER-MOBILE-11-AUTH-METHODS.md`.

### CUSTOMER-MOBILE-10 — Reference-led welcome and authentication (2026-10-27)

Implement welcome, three illustrated information screens and matching existing login/signup only. Verify navigation, persisted completion/retry, all 20 locale layouts, large text/landscape, existing authentication, analysis and rendered previews. Source 0.9.0+10; APK packaging/deployment remains separate. See `CUSTOMER-MOBILE-10-WELCOME-AUTH.md`.

### CUSTOMER-MOBILE-9 — Compact profile settings (2026-10-27)

Implement the approved compact profile controls and persistent new profile photos. Verify outer account actions, all 20 layouts, picker consent/cancellation, null-expiry persistence, legacy retention, private ownership, removal/deletion and races. Migrate/deploy the API before distributing source 0.8.0+9; no APK assembly or production changes in this task. See `CUSTOMER-MOBILE-9-PROFILE-SIMPLIFICATION.md`.


### CUSTOMER-MOBILE-8 — Native Firebase wiring (2026-10-27)

Verify native-resource fallback, config precedence, placeholder/missing configuration, project identity checks, phone capability refresh, push readiness and all existing mobile flows. Process Android Google Services resources and compile Kotlin/manifest without assembling an APK. Source version is 0.7.1+8; production settings and device delivery remain rollout steps. See `CUSTOMER-MOBILE-8-FIREBASE-WIRING.md`.


### CUSTOMER-MOBILE-7 — Profile and header (2026-10-27)

Implement the approved profile/header slice and private photo storage behind the existing customer backend. Validate all 20 narrow-screen layouts, zero-credit routing, consent cancellation, image normalization, owner isolation, expiry/removal/account deletion and late-response races. Migrate/deploy the API before distributing source version 0.7.0+7. Do not build APKs, activate Firebase or add paid checkout in this slice. See `CUSTOMER-MOBILE-7-PROFILE-HEADER.md`.


### CUSTOMER-MOBILE-6 — Country and account UI (2026-10-27)

Implement the approved country/profile/About/version changes while leaving Firebase configuration deferred. Validate country persistence/formatting, profile save/error states, absence of the Licenses section, installed-version metadata, 20-language keyboard layouts and native Android plugin compilation. No APK assembly or production change. See `CUSTOMER-MOBILE-6-ACCOUNT-UI.md`.

### CUSTOMER-MOBILE-5 — Email and phone codes (2026-10-27)

Implement the explicitly requested email/phone OTP and six-digit-code slice. Validate code binding/replay/expiry, ownership isolation, recent sign-in, disabled configuration, existing login regressions, all 20 layouts and Android plugin compilation without assembling APKs. Firebase configuration, real SMS/device tests and production rollout follow separately. See `CUSTOMER-MOBILE-5-OTP.md`.

### CUSTOMER-MOBILE-4 — Customer languages (2026-10-27)

Explicitly approved customer-language follow-up: all 20 bundled catalogs, locale persistence/account synchronization, signup support, Arabic/Urdu RTL, localized notifications/consent and long-label layouts. Verify resource/placeholder coverage, identifiers/customer data preservation, all locale layouts, preference rollback, backend validation/isolation and durable consent. Native-speaker and real-device acceptance remain release follow-ups. Do not build APKs or activate/publish Firebase/app-store delivery in this slice. See `CUSTOMER-MOBILE-4-LANGUAGES.md`.

### CUSTOMER-MOBILE-3 — Customer services and distribution (2026-10-26)

Approved follow-up implements support/policy pages, private inbox and optional prepared Firebase delivery, plus separate customer direct-APK distribution through existing release management. Verify isolated database ownership/expiry/retry behavior, session-refresh/revocation handling, HTTP validation, mobile service screens and release UI. Firebase/APNs delivery and iOS/device acceptance remain pending real configuration. No production migration/deployment, external sends or APK build/publication is authorized in this implementation. See `CUSTOMER-MOBILE-3-SERVICES.md`.

### CUSTOMER-MOBILE-2 — Working Try-On, free trial and Store QR (2026-10-26)

The user explicitly authorized this later mobile slice: premium imagery/theme, working photo Try-On, Saved/download/expiry, free trial for customers with no active personal plan, real Plans/credits and Store QR sponsorship. Implement and validate ownership, consent, idempotent/concurrent quota admission, refund behavior, 7-day inputs/30-day mobile results, tenant isolation, QR daily limits, shared Store billing and separate dashboard aggregates together. Verify migration on a disposable database, focused API/web tests, Flutter analysis/tests and actual rendered screen reviews. Production migration/deployment, storage lifecycle verification, device acceptance and rebuilding/distributing the customer APK remain deployment steps; no APK build is authorized in this task.

### Android release signing configuration (2026-10-26)

Configure explicit release signing for mobile and kiosk, preserve the key that
matches the existing kiosk APK, create a separate mobile release key, and keep
private files ignored by Git and Docker. Verify certificate continuity,
Gradle signing reports/validation without packaging APKs, and inspect the
missing-configuration guards. Document private backup and the mobile debug-to-release
transition. No UI, backend, native feature or automatic-update work is included.

### Flutter app folder reorganization (2026-10-26)

Move the customer app to root `mobile/` and the kiosk app to root `kiosk/`.
Update documentation, branding tooling, review-output paths and Docker build
exclusions. Verify source/asset preservation, ignored signing/build files,
dependency resolution, both Flutter test suites and analysis. Preserve existing
uncommitted app work. Do not build APKs or change backend behavior for this move.

### Customer app default backend configuration (2026-10-26)

Add the approved bundled API origin and asynchronous bootstrap to the existing customer app so normal Flutter run/APK commands need no API URL argument. Preserve optional overrides and existing API validation. Verify real asset loading, mock customer-route construction, override precedence, blank fallback, malformed/missing configuration and unsafe-origin rejection. Run customer Flutter tests and analysis, without contacting production or building APKs.

### Web count-up and shared loading optimization (2026-10-25)

Implement the approved shared metric animation, bounded session-scoped access caching/in-flight deduplication, progressive dashboard/Shopify loading and isolated debounced product queries. Verify animation completion/formatting, accessibility, reduced motion and cleanup; verify expiry, identity/Store isolation, writes/access-event invalidation, late responses, access denial, progressive results and preserved navigation/mutations. Run focused and full web regression tests, UI/web type checks, scoped lint and the production web build. No real mail, live financial actions, migrations, deployment or APK builds are included. Production speed improvements require before/after field timings; browser visual acceptance requires enabled browser access.

### Customer password-change notification (2026-10-25)

Queue the separate customer security email within the successful reset transaction using the existing encrypted outbox. Verify one queued notice for a successful single-use reset, none for invalid/replayed codes or rollback, and asynchronous SMTP retry without undoing the completed reset. Use the disposable customer-auth database and simulated sender; no real email, migration or APK build is needed.

### Dashboard names, shared Capitalio styling and tooltips (2026-10-25)

Implement the approved normal **Dashboard** / **Mobile Dashboard** labels and directional styled tooltips. Fix sidebar spacing and use existing Capitalio panels/icons/charts for mobile-specific metrics. Replace native action tips through shared UI components and key raw navigation/action triggers. Verify hover/focus/descriptions, Escape, disabled actions, dialogs, secret visibility, navigation and both dashboards; run the web regression suite, UI/web types, scoped lint and web production build. No APK builds, migrations, backend logic changes or deployment are included. Real-browser visual acceptance remains dependent on enabled local browser access.

### Dashboard sidebar switch and mobile metrics (2026-10-25)

Implement the requested existing-sidebar toggle with Business default, independent row navigation, synchronized animated type label and separate platform-only Mobile dashboard. Preserve Business data scope and behavior. Verify switch isolation, collapsed/drawer behavior, route/access gating, impersonation exclusion, range/stale-request handling, unavailable-versus-zero states, CSV separation and aggregate SQL without PII. Run focused web/API tests, real disposable PostgreSQL aggregation checks, types/lint and the web production build. No APK builds, migrations, deployment, real customer emails or payment/provider calls are included. Browser visual acceptance depends on enabled local browser access.

### Supplied app/PWA icon assets — no APK builds (2026-10-25)

Replace launcher/PWA/favicon source assets with the user's attached X logo and update PWA/Apple metadata. Reuse the exact supplied source, generate native sizes/Windows ICO/normal and maskable PWA variants, and verify file references, dimensions, ICO frames and maskable safe area. Do not run APK/application package builds for this update; existing binaries remain unchanged. This supersedes the earlier build instruction for this specific follow-up.

### CUSTOMER-MOBILE-1.1 — Logo assets and skeleton verification (2026-10-25)

Replace the temporary customer logo/launcher artwork with the approved logo and derived X, preserving independent Flutter presentation. Add native Android/iOS splash assets and genuine request-driven skeletons for startup/session restoration/profile. Verify packaged logo rendering, pending/error/ready transitions, reduced motion, narrow layouts and existing auth navigation; run Flutter analysis, focused mobile tests and an Android debug build. iOS native visual/build acceptance still requires macOS/device testing. No backend, billing, QR or media storage changes are included.

### CUSTOMER-MOBILE-1 — Approved first mobile slice (2026-10-25)

User authorization starts the customer app with independent Flutter UI, four onboarding slides, customer-only authentication, verified signup/recovery, secure sessions, Home/Saved/Me, profile/preferences and reauthenticated deletion. Add a customer-only migration and disabled-by-default backend module. Keep kiosk/commerce behavior and their retention unchanged. Verify email/code lifecycle, account isolation, OAuth validation, session rotation/replay, reset revocation, deletion, API validation, widget flows, narrow-screen/accessibility layouts and an Android debug build. Email delivery tests must use a simulated sender. Apply migrations only to a disposable local database during development.

Live acceptance requires configured SMTP encryption/account, distinct customer secret, Google Android/iOS/server OAuth clients, Apple capability/provisioning, reviewed published legal/support URLs, staging migration and real Android/iOS testing. iOS compilation/signing requires macOS. A debug build is a development artifact, not a published app.

Next slice: consented person/outfit uploads, private assets, customer-owned durable generation through shared SelfX orchestration, Saved plus 30-day mobile generated-result expiry/cleanup and seven-day original-input cleanup. Then add separate personal plans/store-native purchasing and verified Store QR sponsorship with server-selected payer, eligible catalog, Store limits and no personal fallback. Referrals/coupons, translations, push delivery, wardrobe/planning and recommendations remain later features. Do not expose paid or generation controls as functioning before these services exist.

### WooCommerce native button styling (2026-10-25)

Implement the approved WordPress-native SelfX Try-On block controls and editor preview using shared block metadata and native style serialization. Preserve launch/eligibility behavior and compatibility with unstyled existing blocks, automatic placement and shortcodes. Verify safe labels, independent styles, submit-button placement and existing plugin behavior, run PHP syntax and JavaScript checks, and rebuild the versioned plugin/stable dashboard ZIP. Actual WordPress editor/theme save/reload checks remain staging acceptance; no deployment or live merchant changes are included.

### Scope-aware dashboard rankings (2026-10-25)

Implement the user's approved platform Store metrics and authorized Store product metrics using existing usage data and shared Capitalio components. Verify complete database Store aggregates beyond bounded detail samples, preserved Store authorization, platform/store switching, unavailable denominators, null/unselectable Store actions, scope-specific formula-safe CSV, stale/failed requests and mobile cards. Run relevant API/web tests, API/web/shared-UI types, lint and production build; review actual built browser interactions with intercepted synthetic data. No migration or deployment is included.

### Shopify layout alignment (2026-10-25)

Implement the user's approved Shopify overview and Store-detail layout matching WooCommerce. Reuse shared commerce monitoring/UI orchestration, preserve existing channel-specific OAuth/sync/disconnect and billing behavior, and verify both channels. Cover Platform/Store authorization, channel-scoped durable usage, completed versus failed sync receipts, normalized domains, view-only controls, required product permissions, navigation/permission races and callback recovery. Run focused API/web tests, disposable PostgreSQL monitoring checks, types, changed-source lint and a production web build. Review actual built Shopify and WooCommerce pages with synthetic intercepted browser data on desktop/mobile and in light/dark themes. Do not deploy or contact production Shopify services.

### WooCommerce monitoring and layout refinement (2026-10-25)

Implement the user's approved Platform overview and redesigned WooCommerce details/setup page. Verify Platform and Store read authorization, cross-Store denial, durable usage counts across billing modes, parent-product counts, pagination/filtering, successful-full-sync receipts, view-only controls, one-time secrets and stale response handling. Run relevant API/web tests, disposable PostgreSQL catalog/overview checks, types, changed-source lint and a production web build. Review the actual built page at desktop/mobile sizes with synthetic intercepted API responses. Deployment is separate.

### Capitalio dashboard implementation (2026-10-25)

Implement the user's approved template adaptation while retaining all Overview visual sections and connecting real SelfX metrics. Maintain the shared UI boundary, authenticated Platform/Store scope, permissions, existing navigation and theme/account controls. Verify metric/CSV mapping, denied requests, scope races, failure/empty states, date filters and analysis interactions. Run shared-UI/web types, changed-source lint and the web production build. Check desktop/mobile/light/dark rendering and real built-page controls with synthetic intercepted API responses; do not modify production authentication or call production APIs for visual QA. No migration or deployment is included.

### Approved commerce follow-ups (2026-10-25)

Implement the user's explicitly authorized Shopify recovery/eligibility/same-Store connection controls, WooCommerce centrally enforced limits and actionable errors, existing-plan native Shopify billing, and WooCommerce 0.4.0 distribution preparation. Paid plan changes start at renewal as explicitly chosen by the user. Verify resumable scans, worker contention, service authentication/Store scoping, frozen financial terms, deferred activation, cap reservations and idempotent receipts with unit and disposable-PostgreSQL tests; run PHP checks, types/lint, production builds, Shopify config validation and GraphQL schema validation. Build an inspected ZIP/checksum. Production migrations, native test-charge acceptance, real Shopify/WooCommerce site checks, WordPress Plugin Check and directory review remain rollout acceptance, not implementation-time deployment/publication. See COMMERCE-FOLLOWUPS-IMPLEMENTATION-REPORT.md for evidence and rollout steps.

### Shopify visitor-limit correction (2026-10-25)

Implement the approved SelfX first-party anonymous marker, verified Shopify browser handoff, one-time capability binding and atomic quota/credit/run admission. Validate cookie security, origin checks, repeat visits, independent Store digests, rejected rebinding/unbound generation, idempotent retries and simultaneous visitor/monthly-cap admission against disposable PostgreSQL. Validate schema/migration, API/web/Shopify types, relevant regressions and changed-file lint. Coordinate API/web/Shopify server deployment with the additive migration; live Shopify browser acceptance remains a rollout check. Do not deploy or perform paid AI execution as part of this change.

### COMMERCE-TRYON-2 — Try-On-only website integrations (2026-10-23)

Implement the explicitly approved Try-On-only scope: Woo plugin launch/button/block, shared customer flow, consent/idempotency and source-owned catalog/kiosk controls; align Shopify normalization. Verify PHP package/harness, frontend controls, backend service and disposable PostgreSQL integration, URL-fetch security, kiosk model/cache/UI regression, types/lint and production compilation. Build ZIP/checksum and document deploy/migration/token/public-site steps. Live WordPress/Shopify acceptance and actual authorized AI generation remain deployment acceptance; do not deploy, send real messages or execute production payments during implementation.

### WOO-1 — Website catalog to Store/kiosk sync (2026-10-22)

Implement the explicitly requested WooCommerce connection/catalog milestone: installable plugin, dashboard credential setup, source normalization, automatic/manual full and incremental sync, safe deletion/finalization and retry/status. Validate PHP, plugin behavior, actual PHP-to-SelfX DTO/database/kiosk contracts, Store isolation, credential denial, ordering/concurrency and web controls; build and inspect the ZIP. Keep a real WordPress/WooCommerce staging install as the remaining acceptance step. Do not claim storefront Try-On/checkout completion or deploy to production during implementation.


### MAIL-2 — Automatic templates and controlled outgoing mail (2026-10-22)

Implement MAIL-2 as explicitly requested: SMTP edit confirmation/locking; editable automatic templates; transactional Store and verified-production-purchase notifications; custom queued sending and delivery history; retirement of the Test Email UI/route. Generate Prisma, migrate a disposable PostgreSQL database, test Store lifecycle and deletion, application review, signup, encrypted snapshots/deduplication/retry, template validation/versioning, custom send limits, SMTP guards and password recovery. Validate web interactions, types, lint and production build. Apply only the additive migration locally after backup; never send real verification emails or change saved SMTP configuration during implementation. Production deployment is separate.


### ROLES-3 — Restore shared defaults and configurable Staff grants (2026-10-22)

Implement ROLES-3 as explicitly requested: repair untouched role initialization, remove the Staff grant ceiling, and preserve saved revocations. Verify migration repair/preservation/replay on disposable PostgreSQL, global grants/revocations across current/future Stores, unauthorized editing, platform permission rejection, permission-dependent product controls, types, lint and production web compilation. Back up and apply the correction to the local application database; production deployment remains separate.


### PRODUCTS-EDITOR-1 / SHOPPING-3 — Product options and kiosk purchasing (2026-10-21)

Implement PRODUCTS-EDITOR-1 / SHOPPING-3 as explicitly requested: dedicated product pages, optional colour images, catalog minimum price and Flutter option/cart/QR/status UI over existing SelfX services. Extend live order execution behind its own disabled-by-default server switch. Verify Store/device/session isolation, image ownership, price/stock changes, one product per catalog row, duplicate retries, out-of-stock Try-On, expiry, uncertain/late payments and bounded idle handling. Validate schema, API/web compilation, responsive editor and targeted Flutter tests. Build a development APK for review. Commercial publication requires the existing production signing identity, configured APK inspector, coordinated database/API/web deployment and certified-device/live merchant acceptance; do not create a replacement signing identity or conduct an unrequested real payment.


### PRODUCTS-RBAC-1 — Product control visibility and role defaults (2026-10-21)

Keep approved initial products.manage defaults for both Store roles and preserve
explicit revocations. Hide unauthorized mutations, retain read-only catalog/stock
presentation and react to refreshed permissions or denied writes. Verify both
defaults and global revocation for current/future Stores against local PostgreSQL,
existing server mutation guards and garment/jewellery UI regressions. Run types,
lint and production compilation. This UI correction needs no migration; deploy
with the pending API/privacy/Store billing changes as applicable.

### BILLING-STORE-1 — Correct Store usage layout and metadata scope (2026-10-21)

Separate Store and Platform-wide usage tables. Verify Store API calls use only
the current Store, global/foreign Store access is denied, kiosk filtering retains
tenant constraints and reassigned kiosk metadata cannot leak through history.
Preserve historical totals. Run billing UI regressions, usage authorization and
aggregation tests, database-backed RBAC checks, types, lint and production build.
Deploy web/API together with AI-PRIVACY-1; no migration is required.

### AI-PRIVACY-1 — Provider presentation cleanup (2026-10-21)

Remove AI identity rollups from UI/API contracts, strip public Lab metadata and
sanitize Try-On errors while preserving backend attribution and authorization.
Keep temporary remote result fetching within SelfX. Verify scoped usage totals,
Lab polling, kiosk/Public API/Shopify regressions, HTTP error handling, secure
bounded image conversion and unaffected payment/authentication errors. Run web
regressions, types, lint and production compilation. Redeploy API and web together;
no migration, credential rotation or provider configuration changes are needed.

### APPS-1 / REGIONAL-1 — Release distribution and account formatting (2026-10-21)

Implement release registry/migration, platform permissions, binary inspection,
private storage, draft/publish/recommend/retire lifecycle, Store download gates,
sidebar/actions and user-owned regional settings with shared formatting. Verify
real PostgreSQL migration/lifecycle, retries, stale revisions, permission denial,
direct private-storage APK upload, real local APK inspection, account
persistence/isolation, timezone rollover/DST/date-only buckets, web regressions,
types/lint/build and desktop/mobile UI. The follow-up Apps catalog adds
platform-managed companion app registration, first APK signer pinning,
manifest-derived version metadata, an empty-state/Add App dialog and individual
APK release cards with published download/copy actions. APK uploads use expiring
presigned storage URLs and durable database-backed validation jobs with polling;
deploy the database migration, API and web together and configure the private
bucket's exact dashboard-origin CORS rules. Provision Java/Android Build Tools,
object storage and configured SelfX release signer fingerprints before built-in
uploads. No automatic kiosk updater or new kiosk binaries/signing keys are
created here.

### AUTH-UI-2 — Login and workspace loading polish (2026-10-21)

Simplify Login without changing session, Google linking, demo gating or return
destination behavior. Add a reusable branded loading view through public
@selfx/ui exports and use it for Google completion, session restoration and Next
route loading boundaries. Preserve failure recovery and section/action loaders.
Verify authentication/navigation regressions, types, lint, production compilation
and desktop/mobile layout including short viewports and reduced motion. Web-only
deployment; no API, migration or Google Cloud configuration change is required.

### AUTH-GOOGLE-1A — Callback redirect regression (2026-10-21)

Set explicit 302 status on every callback redirect. Reproduce the empty-200 bug
and verify the fix through the real NestJS/Fastify HTTP response pipeline, using
simulated Google/session services. Assert statuses, destinations and cookie
headers across success/link/cancellation/signup-required/errors and disabled
configuration. Run auth regressions, API types, lint and compilation. Redeploy
the API and begin a fresh Google sign-in; no migration, frontend change or Google
Cloud configuration change is needed for this correction.

### AUTH-GOOGLE-1 / DEV-PLATFORM-1 (2026-10-20)

The initial Platform-only console/API key access has been superseded by the
Store Developer API module described in PRD DEV-STORE-1: Store plan feature
`PUBLIC_API` controls availability, shared Store roles control view/manage, and
Platform permissions retain cross-Store administration. Preserve
kiosk/Shopify/WooCommerce authentication. Add the Google
identity migration, code-flow verification, secure account linking, shared session
issuance, conditional buttons and permission-aware completion/signup redirects.
Verify disabled configuration, callback validation/replay/expiry/browser binding,
account linking conflicts, password/version checks, concurrent signup, Starter
onboarding, suspension, password/session/recovery regressions and Platform-only
Store- and Platform-scoped Developer/API execution. Run real local PostgreSQL migration/auth tests, types,
lint and production builds. Deploy the migration, all API instances and web before
enabling Google. Google Cloud credentials/branding/redirect registration and live
Google smoke testing are operator setup. See AUTH-GOOGLE-1-IMPLEMENTATION-REPORT.md.
No customer-account, APK login/payment or new sales channel is implemented here.

### PAYMENTS-1K — Honor gateway availability in Store settings (2026-10-20)

Filter the Store API catalog and UI by supported/enabled policies; preserve the
full Platform registry. Remove routine Store verification UI while retaining
backend histories and reconciliation. Verify missing/disabled/unsupported
catalogs, empty UI, policy disable/re-enable without data loss, setup/edit/select
denials and rejection of new payment attempts before provider calls. Run focused
UI, controller and PostgreSQL regressions, types, lint and production web build.
No migration or new environment variable is required. Deploy API and web for the
new visibility contract. This work does not implement or enable player APK or
live checkout payments.

### ROLES-2 — Application-wide Store roles (2026-10-19)

Implement shared Store Admin/Staff persistence, conservative migration, global
versioned/audited edit API, runtime resolution, read-only merchant viewing and
registry UI without Store controls. Retire Store-specific permission mutations
and authorization overrides while retaining memberships, plans and tenant IDs.
Verify multi-Store grant/revocation, future-Store inheritance, empty maps,
concurrency, migration with differing legacy maps, authority/impersonation denial,
tenant isolation, Staff limits and account/payment/entitlement regressions.
Apply the new migration and deploy API/web together; old API instances must not
continue authorizing from legacy maps. Review the initial common maps deliberately
before broad rollout. No automatic permission expansion. This supersedes ROLES-1
Store selector, per-Store editing and no-migration rollout guidance.

# SelfX Virtual Try-On

## Implementation Plan

### PAYMENTS-1I — Simplify gateway presentation and secret inputs

Update provider assets, cards and fixed-header/footer single-column setup/edit
dialogs. Share saved-secret presence UI and typed-password visibility controls.
Verify new vs saved fields, untouched-secret payloads, no Salt Key reveal,
password reveal/reset, retained verification/history, authorization visibility
and desktop/mobile scrolling. Run affected UI tests, shared/web types, lint and
web production build. No migration or new environment variable is required.

### PAYMENTS-1H — Gateway settings UX and lifecycle

Implement Store cards, summary counts, selection switches, prefilled Edit modal
and confirmed deletion. Add scoped editable-detail/PATCH/DELETE routes using
existing permission and Store-lock/version contracts. Verify blank key retention,
replacement, unchanged saves, verification reset, deletion/recreation, history and
late success, stale writes, concurrency, isolation and impersonation rejection.
Run payment UI/controller/DB regressions, API contract checks, types, lint and
builds. Deploy API before web; no new migration or environment variables. No real
payments, production mutations or automatic credential changes are part of this
local implementation. See PAYMENTS-1H-IMPLEMENTATION-REPORT.md.

### PAYMENTS-1G — Store production QR verification

Add environment-specific endpoint validation, execution switches, encrypted
production snapshot provenance, Store-only database constraint and explicit live
popup/history labels. Verify signing/routing, missing endpoint/switch rejection,
Store/platform boundaries, real-money metadata, old-account callbacks/status,
expiry/replay/concurrency and existing order regressions with simulated providers.
Run payment UI/API tests, TypeScript, lint and production builds. Apply migration,
deploy API then web. Configure the production endpoint only after PhonePe confirms
the account's v3 Dynamic QR contract; this external prerequisite is outstanding.
Do not perform real payments, deploy production, enable customer checkout or APK
Buy as part of this local implementation. See PAYMENTS-1G-IMPLEMENTATION-REPORT.md.

### PAYMENTS-1F — Allow another UAT test after QR expiry

Update the shared Store/platform guard and Generate action together. Verify active
test reopening, expired pending/unknown/preparing renewal, distinct transactions,
same-key replay, concurrent starts, automatic UI expiry and late verified success
on an older test. Run payment regressions, typechecks and changed-file lint.
Apply the QR-renewal index migration, then deploy API and web. No new environment
variable is required beyond PAYMENTS-1E prerequisites. Do not change live shopping
payment handling.

### PAYMENTS-1E — QR popup and actionable diagnostics

Add the immediate Store QR dialog, resumable results and expiry countdown. Add
safe provider transport/adapter failure classification and persist separate
initialization/latest-check diagnostics using the additive migration. Verify
redaction, popup loading/duplicate/retry behavior, terminal results, expiry,
historical unknown tests, Store/platform boundaries, late success and existing
order-payment handling with simulated provider calls on fresh local PostgreSQL.
Run API/web typechecks, changed-file lint, API/OpenAPI initialization and builds.
Deploy the migration before the updated API, then deploy web. No new environment
variable; live provider acceptance and real merchant enablement remain separate.
See PAYMENTS-1E-IMPLEMENTATION-REPORT.md for rollout and limits.

### ROLES-1 — Unified role management

Replace the platform-only Roles page with one scoped workspace for all five
approved role types. Reuse existing role tables and replacement APIs, centralize
delegation/hierarchy checks, preserve saved revocations and make legacy ordinary
platform bootstrap identities follow their saved role maps. Keep Superadmin,
Store isolation, Staff administration limits and final-Admin protections intact.
Verify Store selection, read-only capabilities, stale saves, impersonation,
effective revocation and account/payment regressions on isolated localhost
PostgreSQL. Run frontend tests, typechecks, changed-file lint and API/web builds.
Deploy API and web together; no new migration or environment variable. See
ROLES-1-IMPLEMENTATION-REPORT.md for behavior and rollout checks.

### PAYMENTS-1D — Store account configuration and UAT verification

Expose existing encrypted gateway setup in direct Store Payment Settings, restrict
account changes to actual Store Admins and add Store-specific UAT probes through
the shared durable engine. Validate Store/platform isolation, credential-version
reset, callback/status verification, retry idempotency, late reconciliation,
environment/availability gates, permissions and navigation. Run payment/order and
purge regressions, initialize API/OpenAPI, apply all migrations on fresh localhost
PostgreSQL, and run API/web builds, typechecks and changed-file lint. Deploy the
additive verification migration before the updated API and web. Keep live checkout,
APK Buy, real-money activation and further gateway adapters deferred until account
capabilities and a separate live integration milestone are confirmed. See
PAYMENTS-1D-IMPLEMENTATION-REPORT.md for operator steps and verification limits.

### KIOSK-STORE-1 — Finish the Store resource boundary

Retire platform kiosk routes/permissions/fleet UI and platform bypass for product
and kiosk operations. Reuse shared services behind Store-scoped lifecycle routes
and Store-only screens. Verify strict authorization, foreign-Store lifecycle denial,
pairing installation conflicts, token revocation, re-pairing, product/stock/catalog
isolation, empty Store navigation, configuration and platform-detail hiding.
Run API/web typechecks, focused tests, changed-file lint and both builds. Deploy
API and web together; no new migration/environment variable or kiosk protocol
change. Review any historical platform devices separately before migration.
See KIOSK-STORE-1-IMPLEMENTATION-REPORT.md for implementation and rollout checks.

### CATALOG-STORE-1 — Retire platform testing catalog

Reuse Store catalog management behind merchant Products navigation, preserve
Store roles and tenant ceilings, remove platform catalog endpoints/UI/sync and
retire old platform product permissions. Remove kiosk fallback in every catalog
lookup. Verify empty catalogs, migrated Store products, vertical isolation,
cross-Store/platform ids, unassigned kiosks, permissions, Store-only currency
loading, navigation and stock regressions. Deploy API and web together without a
new schema migration; refresh kiosk caches online. No production transfer or data
deletion runs automatically. This approved evolution supersedes earlier platform
catalog fallback requirements.


### USERS-4 — New login for a Store without an Admin

Add Superadmin-only inline creation to Edit Store and one shared backend route.
Reuse first-admin assignment inside the account-creation transaction. Verify
authorization, duplicate/deleted email rejection, inactive/renamed Store guards,
current Admin protection, concurrent creation, rollback, safe password handling
and preserved products, stock, subscription and history. Run Users and deletion
regressions, popup/UI tests, typechecks and changed-file lint. Deploy API and web
together; no new migration or environment variable is required. No production
account is created automatically by deployment.


### USERS-3 — Store Admin selection and email editing

Add Superadmin-only inline account controls to Edit Store. Reuse shared account
mutations and first-admin logic through explicit, validated context-specific APIs.
Verify selected-Store membership, protected/deleted targets, duplicate/stale
emails, session invalidation, multiple/shared admins, preserved credentials and
permission ceilings, ownerless repair and single-popup UI states. Run existing
account/deletion regressions, UI tests, typechecks and lint. Deploy API and web
together; this milestone needs no new migration or environment variable.


### USERS-2 — Approved deletion and role consolidation

Implement five business roles, User Management/Users/Roles labels, confirmed
Superadmin account deletion, Store Admin removal of Staff, deleted identity
display, and separate Superadmin permanent Store deletion. Consolidate legacy
roles using a tracked migration while retaining internal enum compatibility.
Store Staff receives product/stock, kiosk and analytics operations only.

Verify soft/hard deletion, credential revocation, deleted-link protection,
cross-Store/peer protection, final-admin safety, shared identities, audit
snapshots, catalog/shopping/PAYG cleanup, kiosk preservation, object cleanup,
legacy role conversion and UI confirmation/error states. Use disposable local
PostgreSQL, run relevant API/UI regressions and typechecks, and provide a rollout
report. Apply migrations before the new API/web; production deletion requires a
separate explicit administrator action. No Superadmin-removal workflow is added.


### USERS-1 — Account edit modal and Store linking

User-approved scope: rename Platform Users to Users; add clear paginated
identity/access details and filters; implement one account edit modal; add
explicit first-owner repair for ownerless active Stores. Reuse existing account,
membership, RBAC, credential version and audit structures. Validate Superadmin
authorization, duplicate emails, stale edits, cross-Store role rejection,
credential invalidation, protected accounts, final-owner disabling and concurrent
first-owner assignment with real local PostgreSQL plus UI regression tests.
Deploy API and web together. No production account mutation is performed by
implementing this feature. New account onboarding/invitations, protected
Superadmin maintenance and ownership transfer remain separate workflows.

### MAIL-1 — Approved SMTP and password recovery

Implement shared email delivery, encrypted Superadmin Mail Settings directly under
Platform Settings, saved-account test sends, Forgot password and single-use
15-minute links. Validate authorization, confidentiality, expiry/reuse, concurrency,
retries, stale session rejection, UI states and preserved Store ownership with
disposable PostgreSQL and simulated SMTP. Add a tracked migration and setup report.
Actual delivery is verified by the operator after configuring SMTP in production.
Invitations and invoice delivery remain separate milestones.

### Store-only account maintenance preparation (2026-10-17)

Prepare and validate a manually invoked preview/apply command for the approved
Avinash account conversion. Keep `super-admin@selfx.local` as independent protected
Superadmin, preserve the existing Store Owner membership and Store RBAC, and revoke
only the target's platform assignments, refresh sessions and active impersonations.
Verify lockout prevention, stale-plan rejection, rollback, audit attribution and
repeat execution using disposable PostgreSQL. Provide Railway commands without
executing against production. No normal role-management bypass or schema change.
See `docs/STORE-ONLY-ACCOUNT-RUNBOOK.md` for the operational procedure.

### Platform catalog transfer preparation (2026-10-17)

Prepare and test an opt-in dry-run/apply CLI to transfer existing platform products
to the real `avinash-stores` tenant. Verify collisions, image copying, unchanged
history/other tenants, rollback and repeat execution using isolated PostgreSQL and
mock storage. Provide Railway operational instructions. This milestone does not
execute against production or retire the platform Products UI/fallback; review
the production dry run and verify the Store transfer before that separate change.

### PAYG-1 — Approved postpaid foundation

Implement pay-as-you-go plan configuration alongside existing plans, UTC
activation-anchored monthly cycles, versioned rate snapshots, unlimited credit
access for active postpaid subscriptions, durable one-credit-per-success metering,
current-cycle verified uncharged history import and Store usage estimates.
Validate with disposable PostgreSQL migrations and tests covering real result
finalization, retries/concurrency, failure rollback, historical deduplication,
tenant constraints, cleanup survival and calendar boundaries. Preserve existing
credit-limited behavior. Stop before invoice generation/sending, tax policy,
automated collection and overdue enforcement. See
`docs/PAYG-1-IMPLEMENTATION-REPORT.md` for behavior and follow-up decisions.

### PAYMENTS-1C — Platform test workspace

The approved UI refinement consolidates credential input, saved-account summary,
QR/result and collapsible history in one responsive dialog. Reuse the shared
credential form while preserving the Store configuration dialog. Verify single
dialog continuity, save failure/secret clearing, cancelled replacement and busy
dismissal protection; payment APIs and persistence stay unchanged.

Implement compact availability cards, separate encrypted platform UAT setup,
durable INR 1.00 test probes/events, signed callbacks, provider status verification,
restart-safe reconciliation and safe test history. Verify RBAC/impersonation,
idempotent concurrent starts, credential revision/replacement, timeouts,
late/conflicting events and isolation from Store orders/stock with simulated
transport and disposable PostgreSQL. Keep actual provider requests gated until
the supplied account is confirmed for UAT Dynamic QR. Complete provider acceptance
testing before production onboarding or APK checkout. Do not implement other
gateways, shared platform checkout credentials, printing or analytics here.

### PAYMENTS-1B — PhonePe order execution, implemented with test gating

Implement durable attempts/events, test-only PhonePe transport, notification
authentication, server-side reconciliation, idempotency, pending-aware expiry,
atomic stock allocation, late success/staff recovery, safe credential snapshots
and Store order visibility. Validate concurrent starts, duplicate/out-of-order
events, mismatched evidence, timeouts, lease/restart recovery, competing holds,
all-or-none multi-item allocation, stale stock edits, account/key rotation and
tenant/device/session authorization with simulated provider responses and isolated
PostgreSQL. Keep live execution and APK Buy unavailable.

After this stage, establish actual UAT credentials and Dynamic QR entitlement,
configure reachable HTTPS callbacks and execute provider simulator success,
failure, pending/delay, restart and callback delivery acceptance tests in a
dedicated test environment. Then plan production merchant activation and APK
product/cart/QR/status UI. Printing, collection, refunds and sales analytics are
separate following stages; analytics must exclude UAT payments.

### PAYMENTS-1A — Configuration and PhonePe protocol preparation

Approved direction: multiple selectable gateways, each Store's own account, one
selected gateway across its kiosks, PhonePe first. Credential environment and
Dynamic QR entitlement remain unknown. First deliver platform gateway
availability, encrypted Store configuration, selection, permission/tenant checks,
audit, optimistic concurrency and PhonePe protocol fixture tests. Show unverified
status and keep payment collection/APK Buy unavailable.

PAYMENTS-1B must complete durable order-linked attempts/events, payment transport,
authenticated callbacks plus server-side status reconciliation, atomic paid stock
allocation, duplicate/out-of-order event handling and late-success recovery/staff
resolution. Confirm UAT/live access before any provider requests. Test with the
appropriate PhonePe simulator/account. A failed network check is unresolved,
not evidence of failed payment. Do not enable production or APK checkout from
configuration alone. Printing, collection and analytics remain following stages.

### SHOPPING-2 — Backend cart, orders, tax and reservations

Explicitly approved scope: multi-product basket and selectable quantities bounded
by stock; five-minute checkout reservation; cancellation/expiry; Store default
tax mode/rate with product-specific rate overrides; order history/detail and Store
tax UI. Backend and Store dashboard first; no APK buying UI or payments.

Implement shared services, additive tenant-constrained migrations, validated
staff/device contracts, idempotent checkout, immutable item/tax snapshots, atomic
last-unit checks, rate limits, expiry sweep and reserved-stock protections for
staff edits. Validate all tax modes/rounding, cross-Store/device/session isolation,
simultaneous checkouts, duplicate retries, stale quotes, cancellation/expiry,
snapshot preservation, migration compatibility, web interactions and builds.

Stop after this stage. Before payment integration ask which merchant provider
to support first, how each Store connects its own account, and how late/pending
payments are reconciled against reservation expiry. Verify provider webhooks and
duplicate/late events before enabling APK product/cart/payment UI. Printer and
collection hardware/workflows remain later decisions, as do shopping analytics.

### SHOPPING-1 — Store catalog stock and pricing

Approved first shopping milestone: native SelfX Store products only; shared stock
across Store kiosks; no-option, size, colour and combined variants; constant or
optional variant pricing; database constraints; permission-guarded APIs; Store
dashboard controls; concurrency protection and actor-attributed audits. Existing
Try-On/catalog availability must remain independent of stock.

Verification requires DTO/domain validation, Store/permission/device isolation,
stale and simultaneous edits, stable option identities, price inheritance and
constant-price enforcement, zero-stock Try-On regression, migration checks,
dashboard interaction tests, formatting/lint and relevant typechecks.

Stop after stock/pricing. Next milestone is orders and atomic expiring reservations,
including immutable order price/item snapshots and Store order history. Ask for
decisions on order quantity/basket, reservation lifetime, cancellation and tax/total
rules before implementing dependent behaviour. Payment adapters, provider onboarding,
verified QR payments, printing, collection, manual refund recording and shopping
analytics follow separately. They are not authorized by SHOPPING-1 alone.

**Version:** 1.0  
**Status:** ACTIVE BASELINE  
**Document Type:** Living Document  
**Last Updated:** 2026-08-11  
**Document:** `06-IMPLEMENTATION-PLAN.md`

---

## Store Onboarding Policy Update - 2026-09-17

Approved current Store onboarding supersedes the earlier Phase 3 manual
activation requirement for platform-created Stores and Shopify self-service
signup only. Implement a dedicated Create Store page and atomic server operation
for ACTIVE tenant, new owner, RBAC and assigned plan; reuse entitlement services.
Preserve legacy application review, suspension, tenant guards and shared signup.
Verification covers required platform permissions, existing-email protection,
inactive plans, rollback, password hashing, active owner scope, summary/validation,
submit protection and unchanged self-service/Shopify authorization paths.

## 1. Purpose

This document defines the recommended implementation order for the SelfX Virtual Try-On platform.

It translates the approved PRD, technical requirements, user journeys, UI/UX flows, and logical database design into practical development phases.

This is a **living implementation roadmap**.

The order, scope, and content of phases may evolve when:

- implementation reveals a better dependency order;
- product requirements change;
- provider capabilities change;
- testing reveals missing requirements;
- infrastructure constraints change;
- security or operational needs require redesign.

Material changes should update this document before or together with implementation.

---

## 2. Implementation Principles

Implementation should follow these rules:

1. Build the smallest coherent foundation first.
2. Do not scaffold every future integration immediately.
3. Do not jump ahead to Shopify, WooCommerce, or mobile before the core platform works.
4. Every database change requires a tracked Prisma migration.
5. Every major API change updates OpenAPI and related tests.
6. Tenant isolation and authorization are required from the first tenant-aware feature.
7. AI provider logic remains behind provider adapters.
8. Long-running Try-On generation remains asynchronous.
9. Every phase ends with tests and verification.
10. Coding agents must stop at the approved phase boundary unless explicitly instructed to continue.
11. Audit infrastructure is introduced incrementally when the first auditable actions appear, not deferred only to the final support/admin phase.
12. Real paid AI provider execution requires a minimal entitlement/quota decision point before provider submission.
13. Early phases include relevant engineering safeguards; final production hardening remains responsible for deeper operational readiness.

---

## 3. Phase Status Model

Each phase may use one of these states:

- `PLANNED`
- `IN_PROGRESS`
- `BLOCKED`
- `COMPLETED`
- `REVISED`

A phase may be revised when requirements change.

Completed production migrations should not be rewritten simply because the implementation plan changes.

---

## STORE-1 — Single-Tenant Store Management

**Status:** UPDATED

Goal:

Implement the customer/admin-facing Store management slice using the product
hierarchy:

```text
SelfX Platform
→ Store
→ Kiosks
```

Implementation scope:

- audit the existing Organization/Store schema and select the compatibility
  strategy before coding;
- expose internal tenant rows as product Stores through
  `/api/v1/admin/stores`;
- implement Store list/create/detail/update/activate/deactivate APIs;
- implement Store Dashboard with Store profile, kiosk metrics and Store-owned
  kiosk list;
- allow pairing a kiosk directly from the Store route;
- validate nested Store kiosk ownership before kiosk detail/configuration
  access;
- reuse existing KIOSK-6A/KIOSK-6B kiosk configuration services and data;
- update visible web copy to Store terminology for affected admin flows;
- add targeted backend and web tests.

Database approach:

- no new migration in STORE-1;
- `organizations` remains the internal tenant table for product Stores;
- legacy child `stores` is not used for STORE-1 Store management.

Do not implement in STORE-1:

- new RBAC/membership rewrite;
- Product Catalog;
- billing/quotas;
- Public API commercialization;
- API Gateway;
- kiosk Flutter app build or client protocol changes.

Verification:

- backend Store service/controller tests;
- affected kiosk pairing/configuration tests;
- web Store page tests;
- API/web typecheck/build where proportionate.

---

## RBAC-1 — Production Store RBAC Foundation

**Status:** UPDATED

Goal:

Implement permission-driven Store membership and role management for the
STORE-1 product hierarchy without duplicating the existing Store membership
relationship.

Implementation scope:

- reuse `OrganizationMembership` as the canonical product Store membership;
- add backend-owned Store permission registry and Store-scoped role tables;
- seed default system Store roles and backfill current memberships;
- add APIs for Store permissions, Store roles, Store users and effective Store
  permissions;
- protect permission/role administration with centralized platform
  authorization for this first slice;
- add Store Users and Store Roles UI sections under Store dashboard.

Deferred:

- email invitation delivery workflow;
- merchant self-service custom permission definition changes;
- Shopify, WooCommerce, billing, Product Catalog and API gateway work.

Verification:

- Prisma schema validation;
- targeted RBAC controller unit tests;
- API and web typechecks.

RBAC-1.1 deployment-readiness validation must additionally prove:

- Prisma client generation and schema validation pass on the deployment target;
- Store RBAC migration constraints protect permission codes, Store role
  ownership, membership-role assignment and duplicate edges;
- `SELFX_SUPER_ADMIN` remains immutable from Admin and Store RBAC paths;
- cross-Store IDOR attempts are rejected by backend authorization and composite
  Store checks;
- effective permissions are deny-by-default, DB-authoritative and immediately
  reflect role, permission and membership revocation without requiring re-login;
- Store default RBAC initialization is idempotent and transaction-safe during
  Store creation;
- global Superadmin kiosk fleet management remains platform-scoped while
  Store-scoped kiosk access validates Store ownership.

## RBAC-2 — Global/Hierarchical Authorization

**Status:** UPDATED

Goal:

Implement the global SelfX permission registry, configurable Platform roles and
Store permission ceilings while preserving RBAC-1 Store users/roles. The default
roles are Platform Superadmin, Platform Admin, Store Admin and Staff; Support
Admin and Platform Staff are retired. Superadmin may create custom Platform
roles from registered permissions.

Implementation scope:

- add `permissions.applicability`;
- add Platform role definition, Platform role permission and Platform user role
  assignment persistence;
- add Store permission grants as the Store ceiling;
- add `/api/v1/admin/access/*` APIs for registry, Platform roles/users and
  Store grants;
- update Store RBAC so effective permissions are role permissions intersected
  with current Store grants;
- add admin web pages for Permissions, Platform Roles and Platform Users;
- show Store granted/unavailable permissions in Store dashboard role
  management.

Deferred:

- direct user permissions;
- impersonation;
- merchant-created permission definitions;
- catalog, billing, analytics, Shopify/WooCommerce and API Gateway changes.

Verification:

- Prisma format/generate/validate;
- backend typecheck and production build;
- RBAC/platform/store/kiosk authorization regression tests;
- web typecheck/build for the new admin pages;
- `git diff --check`.

---

# 4. Phase 0 — Repository & Engineering Foundation

**Status:** PLANNED

### Goal

Create the technical workspace without implementing business features.

### Implement

- npm workspace root
- Turborepo
- root `build:web` script for dependency-aware production web builds through
  Turborepo
- Node.js runtime configuration
- shared lint/format/typecheck configuration
- initial folder structure:
  - `frontend/web`
  - `backend/api`
  - `backend/worker`
  - `kiosk`
  - `mobile`
  - `integrations/shopify`
  - `integrations/woocommerce`
  - `packages/ui`
  - `packages/api-client`
  - `packages/shared`
  - `packages/config`
- environment-variable conventions
- `.gitignore`
- local development scripts
- basic README/start instructions

### Do Not Implement Yet

- authentication
- database business tables
- Try-On
- FASHN
- kiosk application
- integrations

### Verification

- `npm install` succeeds
- root lint/typecheck scripts work
- web/api/worker can each start with placeholder health output
- no secrets are committed

### Stop Condition

Repository scaffolding works and no business feature has been started.

---

# 5. Phase 1 — PostgreSQL & Prisma Foundation

**Status:** PLANNED

### Goal

Establish database connectivity and migration discipline.

### Implement

- PostgreSQL connection
- Prisma initialization
- base Prisma configuration
- UUIDv7 primary-ID strategy
- migration workflow
- CI/test database configuration
- first minimal migration

### Initial Tables

Only tables required for the next authentication/tenant phases should be created.

Likely initial entities:

- users
- user_sessions
- platform_role_assignments
- audit_logs foundation where needed for early security actions
- organizations
- organization_memberships
- stores
- membership_store_scopes

Exact ordering may be split across Phase 1 and Phase 3 if implementation benefits from smaller migrations.

### Verification

- clean database can be created from migration history
- `prisma migrate dev` works locally
- `prisma migrate deploy` works against a test/staging database
- UUIDv7 values persist as PostgreSQL native UUIDs
- migration history is reproducible
- UUIDv7 generation is application-layer unless a later approved implementation decision explicitly selects database-side generation

### Stop Condition

Prisma/PostgreSQL foundation is working and tracked migrations are established.

### Phase 1 Implementation Notes

Phase 1 uses `backend/database` as the canonical server-side Prisma workspace package.

The Prisma schema and tracked migration history live under:

```text
backend/database/prisma
```

UUIDv7 generation is application-layer. The selected Phase 1 implementation is the npm `uuid` package, wrapped by `backend/database/src/uuid.ts`, with primary IDs stored as PostgreSQL native `uuid` columns and no database-side UUID default.

Root database workflow scripts:

- `npm run db:validate`
- `npm run db:generate`
- `npm run db:migrate:dev`
- `npm run db:migrate:deploy`
- `npm run db:migrate:status`
- `npm run db:test:uuid`

---

# 6. Phase 2 — Staff/Admin Authentication & Sessions

**Status:** PLANNED

### Goal

Implement secure staff and admin authentication.

### Implement

- email/password login
- Argon2id password hashing
- short-lived JWT access token
- rotating revocable refresh session
- secure browser session flow
- logout
- logout all sessions
- password change/revocation behavior
- rate limiting
- auth audit events using the early audit foundation
- OpenAPI auth documentation

### Database Changes

May require:

- users
- user_sessions
- password/security metadata
- audit_logs if not already present

Create new migrations if not already present.

### Tests

- successful login
- invalid password
- revoked session
- refresh rotation
- refresh reuse detection where implemented
- disabled user
- logout
- session expiry

### Stop Condition

A user can authenticate securely and sessions can be revoked without implementing organization authorization yet.

---

# 7. Phase 3 — Organizations, Stores, Memberships & RBAC

**Status:** PLANNED

### Goal

Implement SelfX multi-tenancy and authorization boundaries.

### Implement

- organization registration/onboarding submission flow
- pending organization shell creation where needed
- organization application review lifecycle
- explicit platform approval/rejection/activation flow
- organization CRUD for ACTIVE organizations and platform-authorized review contexts
- store CRUD
- organization membership
- predefined roles
- permission-driven RBAC with centralized permission resolution/guards
- explicit store scopes using ALL_STORES versus SELECTED_STORES semantics
- separate SelfX platform role assignment handling
- active organization context as UI/application context only, not a trusted JWT security boundary
- explicit organization/store resource routes such as `/api/v1/organizations/:organizationId/...` and `/api/v1/organizations/:organizationId/stores/:storeId/...`
- server-side permission guards
- tenant-aware query patterns
- platform permissions for SelfX admins
- owner invariants for final active ORGANIZATION_OWNER protection
- normal tenant guard requiring organization status ACTIVE
- pending initial-owner membership activation on organization activation
- audit events for membership, role and store-scope changes

### Organization Onboarding Baseline

Registration is not activation.

Phase 3 must not implement `POST /organizations` or an equivalent registration endpoint as immediate creation of an `ACTIVE` organization with unrestricted owner access.

A registration may create:

- an organization shell with status `PENDING_ACTIVATION`;
- an `organization_applications` record;
- an intended initial `ORGANIZATION_OWNER` membership with status `PENDING_ACTIVATION`.

Application statuses:

- DRAFT
- SUBMITTED
- UNDER_REVIEW
- NEEDS_INFORMATION
- APPROVED
- REJECTED

Organization operational statuses:

- PENDING_ACTIVATION
- ACTIVE
- SUSPENDED
- ARCHIVED

An approved application may still leave the organization in `PENDING_ACTIVATION` while commercial, payment, document, verification or contract prerequisites remain.

Activation requirements must be configurable/evolving and must not be hard-coded to one universal checklist.

Phase 3 may support manual activation eligibility confirmation by an authorized SelfX platform administrator.

Phase 3 must not implement billing/payment processing or document uploads.

Platform review/approval endpoints must be separate from merchant tenant endpoints and protected by centralized platform permissions such as:

- ORGANIZATION_APPLICATION_REVIEW
- ORGANIZATION_APPLICATION_APPROVE
- ORGANIZATION_APPLICATION_REJECT
- ORGANIZATION_ACTIVATE
- ORGANIZATION_SUSPEND

Normal organization/store management APIs operate only on `ACTIVE` organizations unless an explicit onboarding/status or platform-review route says otherwise.

### Initial Role and Permission Baseline

Phase 3 implements the predefined organization/store roles:

- ORGANIZATION_OWNER
- ORGANIZATION_ADMIN
- ORGANIZATION_STAFF
- STORE_OWNER
- STORE_MANAGER
- STORE_STAFF
- KIOSK_OPERATOR

SelfX platform roles remain separate:

- SELFX_ADMIN
- SELFX_SUPER_ADMIN

The default Store roles are Store Admin and Staff. Support Admin is retired.
Superadmin may create custom Platform roles using registered permissions.

Platform roles must not be represented as merchant organization memberships.

First production `SELFX_SUPER_ADMIN` initialization uses a dedicated manual
operator bootstrap command for an empty production user database. Existing
development bootstrap scripts remain non-production only. The production
bootstrap requires `NODE_ENV=production`,
`SELFX_PRODUCTION_BOOTSTRAP_ENABLED=true`,
`SELFX_PRODUCTION_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPER_ADMIN`, dedicated admin
email/password/display-name inputs, standard email normalization and
`PasswordService` hashing. User creation and active platform role assignment
must happen atomically under a transaction-scoped advisory lock, with safe retry
only for the exact already-initialized admin. No public endpoint, signup route,
direct SQL workaround, schema migration, startup seed or demo production
account is introduced.

Permission baseline:

- ORGANIZATION_OWNER can read/update the organization, manage all stores, view memberships, invite/update staff, assign organization/store roles, change store scopes, suspend/reactivate staff and perform ownership-level actions.
- ORGANIZATION_ADMIN can read the organization, update normal organization settings, manage all stores, view memberships, invite staff, update normal staff memberships, assign non-owner roles, change store scopes and suspend/reactivate non-owner staff.
- ORGANIZATION_ADMIN cannot grant ORGANIZATION_OWNER, remove or demote the final active ORGANIZATION_OWNER, or perform ownership-transfer actions unless explicitly approved later.
- ORGANIZATION_STAFF can read permitted organization information and stores permitted by scope rules, with no organization, store-creation/deletion or membership administration.
- STORE_OWNER can read required organization information, manage assigned stores and read staff relevant to assigned stores, with no organization-wide administration, unrelated-store management or ownership-level organization actions.
- STORE_MANAGER can read required organization information, manage assigned stores and read staff relevant to assigned stores, with no organization-wide administration, unrelated-store management or organization membership administration.
- STORE_STAFF can read assigned-store information needed for operation, with no organization, store or membership administration.
- KIOSK_OPERATOR has only minimal staff-facing access required for assigned kiosk/store workflows, assigned-store scope only, and no organization or staff administration.

Future product, kiosk, analytics, integration and billing permissions may be added when those domains are implemented. Custom merchant roles remain out of scope.

Owner invariants:

- an organization must never lose its final active ORGANIZATION_OWNER through normal membership mutation;
- non-owner administrators cannot grant ORGANIZATION_OWNER;
- ownership transfer must eventually use an explicit controlled operation;
- ordinary role-update endpoints must not silently perform ownership transfer.

### Organization Context Rules

Do not place trusted organization/store authorization state in the staff JWT.

The access JWT remains primarily user/session identity.

For organization-scoped resources, the server must independently validate:

1. authenticated user;
2. active membership;
3. organization identity;
4. organization status is `ACTIVE`;
5. required permission;
6. store belongs to the organization where applicable;
7. store is within the user's authorized scope where applicable.

A frontend active-organization selector is UI state only and is never a security boundary.

A valid membership in a `PENDING_ACTIVATION`, `SUSPENDED` or `ARCHIVED` organization must not provide ordinary operational access.

### Store Scope Representation

Store authorization must be explicit.

Phase 3 must represent membership store access as:

- `ALL_STORES` — membership may access all stores in the organization only when its role/permissions allow all-store access;
- `SELECTED_STORES` — membership access is limited to rows in `membership_store_scopes`.

An empty `SELECTED_STORES` scope means no store access. It must never mean all stores.

### Required Security Tests

Tests must prove:

- user cannot access another organization;
- changing `organizationId` in the URL cannot bypass membership checks;
- changing `storeId` cannot access a store outside the organization;
- changing `storeId` cannot access an unauthorized store within the same organization;
- suspended membership has no tenant access;
- organization-wide scope behaves correctly;
- selected-store scope behaves correctly;
- platform roles do not accidentally become tenant memberships.
- pending organization registration does not expose normal tenant operations;
- approved application with `PENDING_ACTIVATION` organization does not expose normal tenant operations;
- organization activation requires platform permission and activates the intended owner membership as designed.

### Database Changes

Implement/refine:

- organizations
- organization_applications
- organization_application_documents as a logical/status foundation only if included in Phase 3 scope
- organization_memberships
- stores
- membership_store_scopes
- platform_role_assignments if not already present
- audit_logs for registration, review, approval/rejection, activation/suspension, membership/role/store-scope changes and manual activation requirement confirmations

Phase 3 requires a new tracked Prisma migration if the existing schema cannot represent ALL_STORES versus SELECTED_STORES unambiguously.

The current Phase 1 schema uses `membership_store_scopes` rows but does not include an explicit `store_scope_mode`, so Phase 3 must add this representation through a new migration. Do not edit the already-applied Phase 1 migration.

Phase 3 also requires a new tracked Prisma migration for onboarding/activation state because the current Phase 1 schema does not include `organization_applications`, `PENDING_ACTIVATION` organization status, or `PENDING_ACTIVATION` membership status.

Phase 3A implementation checkpoint:

- migration names: `20260811000001_phase_3a_enum_preparation` and `20260811000002_phase_3a_organization_onboarding`;
- API module: `backend/api/src/organizations/organizations.module.ts`;
- applicant routes: `/api/v1/organization-applications`;
- platform routes: `/api/v1/platform/organization-applications` and `/api/v1/platform/organizations/:organizationId/activate|suspend`;
- activation requirements table/model: `organization_activation_requirements` / `OrganizationActivationRequirement`;
- ordinary tenant active-organization check: `OrganizationTenantGuardService`.

Phase 3B implementation checkpoint:

- no new Prisma migration was required;
- merchant permission mapping: `backend/api/src/organizations/merchant-permissions.ts`;
- tenant authorization service: `backend/api/src/organizations/tenant-authorization.service.ts`;
- tenant management service: `backend/api/src/organizations/tenant-management.service.ts`;
- normal active-tenant routes are provided by `OrganizationsController`, `StoresController` and `MembershipsController`;
- store archive behavior uses existing `StoreStatus.CLOSED`.

Phase 3C implementation checkpoint:

- migration name: `20260811000003_phase_3c_security_hardening`;
- role/store-scope compatibility is centralized in `backend/api/src/organizations/merchant-permissions.ts` and enforced by `TenantManagementService`;
- store-scoped roles (`STORE_OWNER`, `STORE_MANAGER`, `STORE_STAFF`, `KIOSK_OPERATOR`) require `SELECTED_STORES`; `ORGANIZATION_OWNER` and `ORGANIZATION_ADMIN` require `ALL_STORES`; `ORGANIZATION_STAFF` may use either supported mode;
- membership store-scope requests accept at most 100 `storeIds`; duplicate IDs, cross-organization IDs, and `ALL_STORES` combined with explicit `storeIds` are rejected;
- final active owner demotion/suspension is protected by transaction-scoped PostgreSQL advisory locking and in-transaction validation;
- organization application status transitions use compare-and-set updates so stale concurrent transitions cannot both succeed;
- UUID path params are validated by the shared `SelfxUuidParamPipe`;
- safe Prisma error mapping is handled by `PrismaExceptionFilter`;
- logout revokes refresh sessions; already-issued short-lived access tokens may remain usable until their configured expiry;
- root flat ESLint includes Next.js-specific rules for `frontend/web`.

### Stop Condition

Multi-tenant authorization is working and tested before product/customer/Try-On features are built, including onboarding/application separation, explicit platform activation, owner invariants, permission-driven guards, organization ACTIVE status enforcement, and explicit all-store versus selected-store scope behavior.

---

# 8. Phase 4 — Shared Web Design System & Admin Shell

**Status:** PLANNED

### Goal

Create the reusable UI foundation before building many dashboard pages.

### Implement

- shadcn/ui as the primary SelfX web component system
- Tailwind CSS as secondary utility/layout infrastructure
- Mantine only by explicit user request
- `@selfx/ui`
- centralized SelfX semantic design tokens
- typography
- form conventions
- buttons
- cards
- tables
- dialogs
- status badges
- empty/loading/error states
- responsive shell
- sidebar/top navigation
- organization switcher

### Do Not Build Yet

Full product/kiosk/analytics modules.

### Verification

- shared components render consistently
- responsive navigation works
- permission-aware navigation can be supported

### Stop Condition

The web application has a stable shared SelfX design system and dashboard shell.

### CORE VTO-1 Roadmap Reprioritization

After Phase 4, SelfX intentionally prioritized an internal development
Virtual Try-On Lab before Product Catalog implementation.

CORE VTO-1 implements only:

- authenticated route `/app/try-on-lab`;
- OpenCV.js client-side image-quality preflight;
- person-image plus garment-image local upload;
- SelfX automatic garment/category/photo-type/generation-profile resolution
  after CORE VTO-1.2, with collapsed internal Lab overrides only;
- versioned API routes under `/api/v1/try-on-lab/runs`;
- server-side provider-neutral Try-On adapter boundary;
- FASHN `tryon-v1.6` adapter;
- temporary validated multipart upload and Base64 data URI provider transport;
- bounded TTL in-memory lab run registry.

CORE VTO-1 uploaded-image preflight policy:

- technical image validation is blocking and remains authoritative at the API
  boundary;
- image quality analysis is advisory for uploaded images;
- blur, dark/bright exposure, low contrast, low but technically valid
  resolution, body-region guidance and garment framing concerns are warnings;
- OpenCV analysis failure after technical validation succeeds is an
  `IMAGE_QUALITY_ANALYSIS_UNAVAILABLE` warning, not an image-invalid failure;
- warning confirmation is ephemeral in the lab and lets the tester re-upload or
  proceed anyway;
- future production analytics may retain warning codes and accepted overrides
  when durable TryOnRun persistence is implemented.

CORE VTO-1.1 Lab UX and telemetry foundation checkpoint:

- the internal Lab shows a passive authorized-use notice instead of a
  customer-style consent checkbox;
- customer-facing web, mobile and kiosk consent remains mandatory before
  camera access, customer photo upload or AI processing;
- the Lab page flow is Images -> Generate Try-On -> Result, using the Phase 4
  SelfX page standards;
- upload cards are compact, use contained image previews, sit side-by-side on
  desktop and stack on mobile;
- Generate Try-On is placed in the main workflow, not as a detached
  header action;
- the Result area keeps a responsive Person, Garment and Generated Try-On
  comparison with a larger preview modal;
- Try Another Garment preserves person input and clears garment, garment
  quality and run state; New Try-On clears both images, warning overrides and
  run state;
- the current run response exposes safe provider-neutral telemetry fields:
  SelfX run ID, channel, provider display metadata, model/profile, garment
  category/photo type, timestamps, elapsed time, status, stable failure code,
  quality warning codes and quality override accepted;
- telemetry must not contain raw sensitive images, generated Base64 telemetry
  fields, face/biometric embeddings, API keys, provider Authorization headers,
  internal stack traces or normal-UI provider prediction IDs;
- provider-neutral future telemetry channels are WEB_LAB, WEB_CUSTOMER, KIOSK,
  MOBILE, SHOPIFY, WOOCOMMERCE and PUBLIC_API. Only WEB_LAB is used here;
- audit logs remain separate from analytics, and durable TryOnRun,
  ProviderAttempt and telemetry persistence waits for the production Try-On
  orchestration/storage phase.

CORE VTO-1.2 automatic garment resolution checkpoint:

- normal Lab use no longer requires visible per-run category, garment photo
  type or generation profile selection;
- SelfX resolves direct-upload garment intent and photo type automatically
  through provider-neutral GenerationPolicyResolver rules;
- only `DIRECT_UPLOAD` is active now, while source contracts reserve
  `SELFX_CATALOG`, `SHOPIFY`, `WOOCOMMERCE` and `PUBLIC_API` for later trusted
  metadata sources;
- browser-side GarmentInputAnalyzer may lazy-load MediaPipe Tasks Vision Pose
  Landmarker for on-model body-coverage analysis, separate from OpenCV image
  quality analysis;
- product-only/no-person images resolve to AUTO/AUTO, upper-body on-model to
  TOP/ON_MODEL, lower-body on-model to BOTTOM/ON_MODEL, and full-body on-model
  triggers one ambiguity question;
- FULL_OUTFIT is retained as a provider-neutral intent distinct from
  ONE_PIECE;
- a collapsed internal Advanced settings area remains for authenticated
  development overrides only and records INTERNAL_LAB_OVERRIDE telemetry;
- safe current-run telemetry includes garment source, resolution sources,
  analysis confidence/body coverage and disambiguation state;
- no Product Catalog, commerce sync, live camera/kiosk capture, durable
  TryOnRun/ProviderAttempt persistence, quota/entitlement execution or paid
  provider automation is added in this checkpoint.

CORE VTO-1 does not implement:

- Product Catalog;
- live camera/WebRTC/kiosk capture;
- blocking pose/body landmark validation;
- durable customer assets/R2;
- production TryOnRun or ProviderAttempt persistence;
- durable analytics persistence or production analytics dashboards;
- Redis/BullMQ;
- entitlement/quota reservation;
- usage/billing;
- customer consent/history;
- 7-day media cleanup jobs.

Productionization remains in the approved later phases. CORE VTO-2 is reserved
for body-region/pose validation, and CORE VTO-3 is reserved for durable assets,
queueing, retention and production Try-On infrastructure.

### KIOSK-1 Reprioritized Implementation Slice

After CORE VTO-1 through CORE VTO-1.2 verified real provider generation,
SelfX approved a narrow kiosk hardware foundation before the full managed
kiosk backend and production kiosk Try-On flow.

KIOSK-1 implements only:

- standalone Flutter Windows desktop app in `kiosk`;
- `CameraService` abstraction with `CameraDevice`, `CameraCapabilities`,
  `CameraState`, `CameraCaptureResult` and `CameraFailure`;
- Windows camera adapter using Flutter `camera` plus `camera_windows`;
- camera enumeration, preferred camera restoration, operator camera selection,
  initialization, preview, still capture, rediscovery and recoverable failure
  states;
- local `preferredCameraId` persistence only;
- `KioskHomeScreen`, `CameraCaptureScreen`, `CaptureReviewScreen` and
  `CameraSettingsScreen`;
- temporary local capture lifecycle and cleanup on replacement/session reset
  where practical;
- still-image-only `opencv_dart` quality analysis after capture with
  versioned thresholds and SelfX `PASS`/`WARNING`/`BLOCKED` semantics;
- tests using fake camera and analyzer services so CI/automated checks do not
  require physical camera hardware.

KIOSK-1 explicitly does not implement:

- FASHN or any direct AI-provider connection;
- SelfX Try-On API upload/submission;
- product/catalog flow;
- customer consent production flow;
- live frame OpenCV;
- pose/body-landmark validation;
- QR handoff;
- kiosk provisioning/device auth/heartbeat;
- server-side camera settings;
- durable assets, R2, TryOnRun/ProviderAttempt, retention jobs, billing or
  payments.

KIOSK-1 dependency notes:

- Flutter SDK verified from local metadata as `3.44.1`, Dart `3.12.1`.
- `camera_windows 0.2.6+4` is selected for KIOSK-1 reliability and official
  Flutter ownership. It does not expose Windows live frame streaming.
- `opencv_dart 2.2.1+4` is selected for Windows still-image quality analysis
  and is compatible with Dart `3.12.1`.
- KIOSK-2 must preserve the camera/application abstraction and may replace the
  camera adapter to support sampled live frames for OpenCV and body-landmark
  readiness.

### KIOSK-1.5 Android Primary & Multi-Platform Hardening Slice

After KIOSK-1 verified Windows camera preview/capture with real hardware,
SelfX approved Android as the primary commercial kiosk deployment platform
while keeping Windows fully supported.

KIOSK-1.5 implements only:

- Android runner/build foundation in the existing `kiosk` Flutter app;
- Android camera permission for still-image capture, without microphone
  permission;
- Flutter `camera` Android CameraX path for enumeration, preview and still
  capture;
- continued Windows support through `camera_windows`;
- platform-neutral camera service wiring so Android/Windows camera details do
  not leak into kiosk screens;
- platform-scoped local `preferredCameraId` persistence;
- responsive hardening for Camera Capture, Capture Review and Camera Settings;
- Android portrait-first commercial kiosk presentation for SelfX's current
  32-inch and 42-inch vertically mounted rental kiosks, while Windows remains
  responsive in portrait and landscape windows;
- Android immersive/fullscreen foundation for kiosk presentation without
  production lock-task/device-owner provisioning;
- documentation for Android hardware testing, USB webcam uncertainty,
  hardware certification and future fleet operations.

KIOSK-1.5 explicitly does not implement:

- KIOSK-2 live frame analysis, MediaPipe pose or subject-aware exposure;
- direct FASHN/provider calls or SelfX Try-On API upload;
- product/catalog, QR handoff, kiosk provisioning, device authentication,
  heartbeat backend, remote fleet control or custom DPC/EMM;
- API Gateway, Redis/BullMQ, R2, durable TryOnRun, retention jobs, billing or
  production signing keys.

Future required milestone before broad SelfX kiosk rental rollout:

- kiosk device identity and provisioning;
- organization/store assignment;
- device authentication and token renewal;
- heartbeat/online state;
- app/version reporting;
- remote configuration;
- camera health and diagnostics;
- controlled dedicated-device/lock-task operations;
- fleet management and remote support workflows;
- SelfX Certified Kiosk Profile for known-good Android box/display/camera/APK
  combinations.

API Gateway remains intentionally deferred. Continue with Clients -> SelfX
NestJS API until Public API commercialization, major partner/commerce traffic,
centralized edge policy/rate-limit needs, independently routed backend services
or significant cross-channel API-management complexity justify adding one.
Application tenant authorization remains in SelfX even if a gateway is later
introduced.

### KIOSK-1.6 Assisted Customer Capture Slice

KIOSK-1.6 improves only the shared Flutter kiosk customer capture experience.

Implemented scope:

- explicit client capture workflow states: preview, preparing, countdown,
  capturing, analyzing, review, photo ready and error;
- portrait-first Android commercial presentation using shared adaptive layouts
  based on logical viewport dimensions/aspect ratio rather than physical inch
  sizes;
- customer **Take Photo** starts a countdown, with instant customer
  **Capture Now** removed;
- countdown duration is a local operator preference with allowed values 5, 10
  and 15 seconds, defaulting to 5 seconds;
- countdown/shutter/capture-success sounds are enabled by default, locally
  configurable off, output-only and non-blocking if playback fails;
- scripted countdown guidance appears outside the live preview in
  `CaptureGuidancePanel`, with large countdown number, final-three emphasis,
  lightweight animation and large **Cancel** action;
- camera preview remains reserved for the customer image, static framing guide
  and future camera-specific KIOSK-2 overlays;
- capture audio uses `CaptureAudioService` with local bundled offline profiles:
  Soft, Classic, Digital and Minimal. The selected profile is stored locally as
  `captureAudioProfile`, and customers do not choose it per capture session;
- capture-success audio plays only after still capture succeeds, and failure to
  play audio never changes the capture result;
- portrait capture, review, photo ready and settings screens stack content
  vertically for 32-inch/42-inch-style mounted displays, while wide Windows
  windows may retain side-by-side layouts;
- cancellation stops timers, invalidates the active countdown and prevents
  delayed capture;
- countdown completion captures exactly one still image and runs the existing
  post-capture OpenCV still-image analysis;
- Review keeps **Retake** and **Use Photo** with advisory quality warnings and
  blocking technical invalidity;
- **Use Photo** opens Photo Ready, while **Continue** remains a temporary local
  placeholder for a later product/catalog/Try-On phase;
- captures remain local and temporary, with cleanup on retake, replacement and
  session reset where practical.

KIOSK-1.6 explicitly does not implement:

- MediaPipe, live OpenCV, automatic readiness, person detection,
  multiple-person detection, body coverage, subject-aware exposure, distance
  estimation or pose stability;
- SelfX Try-On API upload, FASHN/provider calls, product/catalog selection,
  QR handoff, fleet backend, device auth, Redis/BullMQ, R2, durable TryOnRun,
  billing or API Gateway.

Verification for this slice should be proportional: format/analyze affected
Flutter source, run targeted kiosk tests for countdown cancellation,
single-capture behavior and local settings, and manually exercise the Windows
USB webcam flow when hardware/GUI access is available. Android runtime
verification must be reported as pending unless real Android hardware is
actually exercised.

KIOSK-1.6.1 adds only the capture guidance layout/audio correction. It does not
add KIOSK-2 live vision, provider calls, Try-On upload, product/catalog flow,
fleet backend or database/server changes.

### KIOSK-2A Live Capture Intelligence Slice

KIOSK-2A introduces on-device live capture readiness for Android while keeping
Windows fully supported through the KIOSK-1.6.1 scripted/still-capture path.

Implemented scope:

- customer CaptureScope selection before camera capture: TOP, BOTTOM and FULL
  BODY;
- CaptureScope remains session/local framing intent, not final garment taxonomy.
  FULL BODY may later resolve to ONE_PIECE, FULL_OUTFIT or another canonical
  garment semantic;
- SelfX-owned live frame abstraction with frame dimensions, timestamp, rotation,
  pixel format and plane metadata;
- Android live-frame implementation using Flutter `camera`/CameraX image
  streams where supported;
- Windows KIOSK-2B preparation only: `camera_windows` remains unchanged because
  it does not expose live image streams;
- `FrameAnalysisScheduler` with centralized target cadence of about 3 FPS,
  newest-frame-wins backpressure, stale-frame dropping and adaptive slowdown;
- semantic analyzer boundaries for pose/person observations and live image
  quality;
- `PrimarySubjectResolver` with provider-neutral PrimarySubject selection,
  visual prominence scoring, normalized TargetSubjectRegion construction and
  ephemeral subject locking;
- active Android ML Kit pose semantics are single tracked/prominent pose only
  with no reliable multi-person awareness. Do not claim background-bystander or
  meaningful-second-person blocking in the ML Kit path;
- `CaptureReadinessEngine` with scope-aware body coverage, locked
  PrimarySubject readiness, stability/debounce and bounded timeout;
- customer guidance stays in `CaptureGuidancePanel` below/beside the preview;
- preview contains the camera image plus subtle scope-aware framing overlay;
- subject-aware live lighting guidance improves on whole-frame brightness where
  practical using the PrimarySubject/TargetSubjectRegion;
- analyzer/live-frame failures degrade to partial/scripted capture rather than
  invalidating the camera;
- timeout exposes **Try Again** and **Capture Anyway**;
- **Capture Anyway** bypasses readiness/quality warnings only, not camera,
  capture, corrupt image or decode technical failures;
- local operator diagnostics for target/effective FPS, dropped frames and
  analyzer latency, PrimarySubject lock state, visual prominence, normalized
  target region, tracking age, analyzer mode and unsupported multi-person
  awareness without raw frame or landmark data;
- BOTTOM scope keeps enough face/full-person framing for current ML Kit pose
  continuity; it does not crop the live camera to legs only;
- full-resolution original stills remain preserved. KIOSK-2A.1 records only
  local ephemeral CaptureScope, PrimarySubject and normalized TargetSubjectRegion
  semantics for future target-only preparation.

KIOSK-2A explicitly does not implement:

- FASHN/provider calls, SelfX Try-On API upload, product/catalog selection, QR
  handoff, fleet backend, device auth, Redis/BullMQ, R2, billing, production
  spoken voice/TTS expansion or API Gateway;
- MediaPipe replacement, explicit multi-person detection, face/identity
  recognition, biometric persistence, target extraction, provider generation or
  compositing;
- Windows live-frame backend replacement. Stop before KIOSK-2B.

Future KIOSK-3 target-only contract:

```text
Original captured still
        ↓
PrimarySubject / TargetSubjectRegion
        ↓
TargetSubjectExtractor
        ↓
padded target model image
        ↓
SelfX API
        ↓
VTO provider
        ↓
generated target region
        ↓
TargetSubjectCompositor
        ↓
final image
```

SelfX owns target-subject selection. Future generation must dress the selected
customer only and leave unrelated/background people unchanged rather than
relying solely on a provider to guess the intended person.

Verification for this slice should include Dart format, `flutter analyze`,
targeted tests for scheduler/readiness/fallback/Capture Anyway semantics,
`flutter build apk --debug`, and Windows build validation when plugin/shared
configuration changes. Real Android-box + USB-webcam verification remains
pending until the certified hardware is available.

### KIOSK-2C Customer Home, Operator Access and Settings Responsiveness Slice

KIOSK-2C adds the kiosk shell around the existing local capture foundation.

Implemented scope:

- startup/default `kiosk` UI is the customer-facing home/idle
  presentation;
- local provider-neutral idle presentation model supports static/slideshow
  semantics and an offline fallback;
- bundled SelfX default video is used as the local fallback until
  organization/kiosk-specific wallpapers are managed from the SaaS dashboard;
- customer **Start Try-On** routes to CaptureScope selection and then the
  existing KIOSK-2A capture/readiness/review/photo-ready flow;
- no visible Camera Settings button on the home;
- hidden top-left double-tap hotspot reveals an operator icon temporarily;
- operator icon opens a 6-digit PIN challenge before settings;
- operator PIN verification is isolated behind `OperatorAccessVerifier`;
- production widgets do not hardcode plaintext PINs, persist PIN input or log
  PIN values;
- failed operator attempts lock operator access for 60 seconds after five
  failures while leaving customer Try-On available;
- leaving settings re-locks operator access;
- Camera Settings is grouped into Camera, Capture, Display, Diagnostics and
  System;
- settings layout scrolls in narrow/portrait Windows and Android kiosk
  viewports and keeps Windows support responsive.

KIOSK-2C explicitly does not implement:

- backend fleet sync, CMS APIs, SaaS dashboard wallpaper management, kiosk
  provisioning/device auth, remote configuration, Product Catalog, QR handoff,
  SelfX Try-On API upload,
  FASHN/provider calls, Redis/BullMQ, R2, billing, migrations or API Gateway.

Verification for this slice should include `flutter pub get`, Dart formatting,
`flutter analyze`, targeted kiosk widget/domain tests for home/operator access
and responsive settings behavior, Android debug APK build when practical, and
Windows build/manual camera validation when hardware and GUI access are
available.

### KIOSK-3A Real End-to-End Kiosk Try-On Generation Slice

KIOSK-3A proves the real kiosk Try-On loop through SelfX without introducing the
full production kiosk backend.

Implemented scope:

- Kiosk Home **Start Try-On** routes to customer-friendly garment image
  selection/preview before photo source choice.
- Provider-neutral kiosk garment input model supports direct local development
  images now and leaves catalog, captured garment and remote asset sources as
  future adapters.
- Normal customer UI does not expose raw local paths, KIOSK milestone labels,
  garment type overrides or photo-style controls. The temporary picker accepts
  supported image files and keeps garment semantics internal.
- Existing CaptureScope, assisted/live capture, PrimarySubject lock metadata,
  Review and Retake behavior are preserved.
- **Use Photo** prepares the full-resolution accepted capture for Try-On. When
  TargetSubjectRegion metadata exists, a padded target image is prepared from
  the original still; unsupported paths use full-frame fallback.
- `KioskTryOnGateway` posts multipart `personImage` and `garmentImage` to the
  SelfX API and polls the existing run until success, failure or timeout.
- The temporary development bridge uses `SELFX_KIOSK_API_BASE_URL` and
  `SELFX_KIOSK_DEV_ACCESS_TOKEN`; it is disabled when either value is missing.
- The kiosk never calls FASHN/provider APIs directly and never stores
  `FASHN_API_KEY`.
- Generation UI displays safe progress and failure states without provider IDs,
  raw HTTP errors, image bytes/Base64 telemetry, stack traces or secrets.
- Result UI displays the generated image directly and supports Try Another
  Garment, Retake Photo and Finish cleanup paths.
- Retry polling for an existing run does not create another paid submission.

KIOSK-3A explicitly does not implement:

- Organizations, Stores expansion, Users/RBAC expansion, Product Catalog,
  physical garment capture, Shopify/WooCommerce source sync, managed kiosk
  provisioning/device auth, fleet heartbeat/configuration, QR handoff, target
  compositing, durable TryOnRun persistence, R2 assets, Redis/BullMQ, billing,
  migrations, API Gateway or backend provider changes.

Verification for this slice should include `flutter pub get`, focused Dart
formatting where practical, `flutter analyze`, targeted kiosk pipeline tests and
existing kiosk camera/home tests. Automated tests must use fake gateways and
must not call real providers. Manual validation should perform at most one paid
provider generation unless a separate test budget is approved. Platform APK and
Windows release builds are not required for this Dart/UI integration slice.

### KIOSK-4A Device Provisioning and Platform Fleet Slice

KIOSK-4A replaces the temporary kiosk user-token bridge for commercial device
identity. Production Try-On generation is connected by KIOSK-4B.

Implemented scope:

- `KioskDevice`, `KioskPairingSession` and `KioskDeviceSession` persistence
  models and migration;
- backend-generated six-digit numeric pairing codes with leading-zero support;
- HMAC pairing-code digest using `KIOSK_PAIRING_CODE_PEPPER`;
- exact `KIOSK_PAIRING_TTL_SECONDS=480` expiry;
- private provisioning secret for kiosk polling and one-time provisioning
  grant;
- anonymous controlled provisioning session create/status endpoints;
- superadmin `/api/v1/admin/kiosks` fleet list, assignment options, pair,
  activate, deactivate, revoke and soft-delete endpoints;
- `PLATFORM`, `ORGANIZATION` and `STORE` assignment validation;
- dedicated kiosk-device access token type `kiosk_device_access`;
- revocable/rotatable kiosk device refresh sessions;
- `session/me` and heartbeat reload current device state from the database;
- kiosk device lifecycle uses `ACTIVE`, `INACTIVE`, `REVOKED` and `DELETED`.
  Only `ACTIVE` devices can authenticate; `DELETED` devices are hidden from the
  normal fleet list while audit history remains;
- Flutter secure storage for device refresh credential and stable random
  installation ID;
- Flutter startup router: no credential -> pairing, valid credential ->
  `session/me` -> customer home, revoked/invalid -> clear and pair;
- pairing screen with six-digit code, backend-time countdown, visual progress
  and automatic code rotation;
- minimum SaaS Kiosks page with Pair New Kiosk modal plus activate,
  deactivate, revoke and delete actions.

KIOSK-4A explicitly does not implement:

- Product Catalog, full Roles/Permissions, Organizations management UI, CMS
  wallpaper sync, remote commands, OTA, analytics/deep telemetry, FASHN changes,
  Shopify, WooCommerce, billing, Redis/BullMQ or API Gateway.

Verification for this slice should include Prisma schema validation, API
typecheck/build, targeted kiosk provisioning/device-auth tests, web typecheck,
Flutter analyze and targeted pairing/startup tests. Platform APK/Windows builds
are not required unless native secure-storage compilation requires separate
platform validation.

Manual verification:

1. Start completely unpaired kiosk.
2. Pairing screen appears.
3. Confirm six numeric digits.
4. Confirm timer begins near 08:00.
5. Confirm visual progress decreases.
6. In Superadmin SaaS open Kiosks.
7. Choose Pair New Kiosk.
8. Enter displayed code.
9. Name kiosk.
10. Choose PLATFORM or organization/store assignment.
11. Pair.
12. Physical kiosk detects approval.
13. Device credentials established.
14. Customer home opens.
15. Restart kiosk.
16. Confirm it restores device identity without re-pairing.
17. Revoke kiosk from Superadmin.
18. Confirm device eventually rejects session and returns to pairing.
19. Confirm new code appears.

### KIOSK-4B Device-Authenticated Production Kiosk Try-On Slice

KIOSK-4B replaces the KIOSK-3A temporary development generation bridge with a
production commercial path for active paired kiosk devices.

Implemented scope:

- production device-authenticated routes:
  `POST /api/v1/kiosk/try-on/runs` and
  `GET /api/v1/kiosk/try-on/runs/:runId`;
- route authentication requires the KIOSK-4A access-token type
  `kiosk_device_access` and rejects human/staff tokens;
- every create/status request reloads current `KioskDevice` status and
  assignment from the database and requires `ACTIVE`;
- `PLATFORM`, `ORGANIZATION` and `STORE` execution context is copied from the
  current device record into the run;
- `KioskTryOnRun` persistence model and migration with device ownership,
  assignment context, required `clientRequestId`, execution status,
  result/error fields and seven-day expiry;
- unique `(kiosk_device_id, client_request_id)` idempotency so retrying the
  same customer generation attempt returns the same SelfX run and does not
  submit another paid provider job;
- production kiosk endpoint works independently of `TRYON_LAB_ENABLED`;
- internal Try-On Lab remains guarded by `TRYON_LAB_ENABLED=true`;
- both Lab and kiosk production paths use the shared provider-neutral
  `TryOnExecutionService` and centralized FASHN adapter;
- Flutter `KioskTryOnGateway` uses `SELFX_KIOSK_API_BASE_URL`, the existing
  `KioskDeviceSessionController` and the device refresh flow instead of
  `SELFX_KIOSK_DEV_ACCESS_TOKEN`;
- revoked/inactive/deleted/unpaired device errors stop generation, clear local
  device auth and route back to pairing;
- customer **Finish** continues to clear customer state while retaining valid
  paired device identity.

KIOSK-4B explicitly does not implement:

- Product Catalog, Organizations management, full RBAC, QR result continuation,
  checkout, billing, Redis/BullMQ, API Gateway, Shopify, WooCommerce, target
  compositing, provider client code in Flutter or broad fleet telemetry.

Verification for this slice should include Prisma schema validation/generation,
API typecheck/build, targeted kiosk production Try-On/idempotency tests,
existing lab gating tests, Flutter analyze and targeted gateway/session tests.
Platform APK and Windows builds are not required because no native platform
configuration changed.

Manual verification:

1. Start a fresh/unpaired kiosk with `SELFX_KIOSK_API_BASE_URL`.
2. Pair it through Superadmin **Kiosks -> Pair New Kiosk**.
3. Confirm customer home opens without a human/staff token.
4. Select one garment.
5. Capture or upload one customer photo.
6. Tap **Use Photo** once.
7. Confirm one `/api/v1/kiosk/try-on/runs` run is created with the device token.
8. Confirm polling reaches generated result through the server-side FASHN
   adapter.
9. Tap **Finish**.
10. Confirm customer capture/result/garment state is cleared and the kiosk
    remains paired.

### KIOSK-4C Secure Customer Mobile QR Photo Upload Slice

KIOSK-4C adds a secure phone-upload person-photo source to the existing paired
kiosk flow. Production kiosk Try-On orchestration is KIOSK-4B.

Implemented scope:

- `KioskCustomerUploadSession` persistence model and tracked migration;
- server-only high-entropy QR capability generation, HMAC digest storage and
  exact `KIOSK_CUSTOMER_UPLOAD_TTL_SECONDS=300` expiry;
- device-authenticated kiosk create/status/cancel/consume upload-session
  endpoints;
- public capability-only status/upload-intent/complete endpoints;
- bodyless customer-upload device requests that send no JSON `Content-Type`
  unless an actual JSON body is present, while multipart requests keep
  client-generated boundaries;
- mobile-upload device auth recovery that refreshes once for
  `DEVICE_TOKEN_INVALID` or `DEVICE_TOKEN_EXPIRED`, retries the original
  request once, routes `DEVICE_UNPAIRED`, `DEVICE_REVOKED`, `DEVICE_DELETED`
  and `DEVICE_INACTIVE` to pairing, and keeps non-auth upload failures in the
  upload retry/cancel flow;
- short-lived signed object-storage PUT/read URLs generated by SelfX only;
- backend image validation for supported MIME type, file signature, byte size
  and dimensions before `READY`;
- public Next.js `/upload/[capability]` page outside the authenticated app
  shell/session provider;
- Flutter kiosk **Use Your Phone** flow with QR display, countdown, polling, ready
  preview, upload-another and use-photo actions;
- Flutter QR reliability behavior: preparation state before valid session,
  countdown only from backend `expiresAt/serverTime`, viewport-derived QR size,
  explicit retry/cancel create-failure UI, safe no-secret diagnostics and QR
  renewal on expiry;
- Flutter photo source choice follows garment selection/preview, with the
  existing CaptureScope resolved internally from provider-neutral garment
  semantics;
- temporary local storage handoff from ready mobile upload into the existing
  capture/generation flow.

KIOSK-4C explicitly does not implement:

- Product Catalog, customer accounts/history, QR result continuation, checkout,
  billing, Redis/BullMQ, API Gateway or provider calls from Flutter.

Verification for this slice should include Prisma validation/generation, API
typecheck/build plus customer-upload service tests, web typecheck/build plus
public upload page tests, `flutter analyze` and targeted kiosk tests around the
photo-source/mobile-upload flow, including compact viewport layout and failure
state tests. APK and Windows builds are not required unless native dependency
behavior specifically requires platform compilation.

### KIOSK-5A Dual Photo Acquisition Slice

KIOSK-5A extends the paired kiosk flow so both garment and model/person photos
can be acquired through either kiosk camera or phone QR upload before one
production Try-On submission.

Implemented scope:

- customer garment scope choice: **Top**, **Bottom** and **Full Outfit**;
- garment acquisition source choice: kiosk camera or phone QR upload;
- garment review with **Choose Another** and **Continue**;
- model/person acquisition source choice: kiosk camera or phone QR upload;
- purpose-bound customer-upload sessions using `MODEL` or `GARMENT`, persisted
  in `kiosk_customer_upload_sessions.purpose`;
- backend consume guard so `GARMENT` sessions cannot be consumed as `MODEL`
  sessions and vice versa;
- customer-acquired garment references map internally to provider-neutral
  garment reference semantics without exposing provider terms in customer UI;
- Finish clears garment, model/person capture, run and result while preserving
  valid paired device identity.

Verification for this slice should include Prisma generation/validation,
customer-upload purpose mismatch tests, API typecheck/build, web public upload
page tests/typecheck/build, `flutter analyze`, targeted kiosk acquisition and
mobile-upload tests, and manual acquisition checks for garment kiosk + model
kiosk, garment phone + model kiosk, garment kiosk + model phone and garment
phone + model phone. Do not run multiple paid provider generations; use at most
one controlled paid smoke generation after acquisition is verified.

### KIOSK-5B Fidelity and Compatibility Slice

Implemented scope:

- garment reference profile resolution so verified person-worn references may
  use ON_MODEL internally, while product/hanger/unknown references use AUTO;
- internal ModelCoverage for accepted model/person photos;
- centralized model/category compatibility: UPPER_BODY supports TOP only,
  LOWER_BODY supports BOTTOM only, FULL_BODY supports TOP, BOTTOM, FULL_OUTFIT
  and ONE_PIECE, and UNKNOWN does not silently assume support;
- Try Another Garment retains compatible model/photo coverage and clears
  garment/run/result/clientRequestId state;
- incompatible retained model/category choices request an updated model photo
  with simple customer guidance before generation;
- backend kiosk Try-On creation refuses known incompatible model/category
  metadata before provider execution;
- category selector selected/inactive visual rules are atomic and centered so
  selected text never becomes invisible.

KIOSK-5B.1 still-image model coverage adds:

- a provider-neutral `ModelCoverageAnalyzer` for downloaded phone model photos;
- Android still-file coverage analysis using the existing ML Kit pose semantics;
- fail-safe Windows/unavailable handling that leaves coverage UNKNOWN;
- no CaptureScope/category-to-coverage mapping for phone uploads;
- no model coverage analysis for garment uploads;
- replacement model uploads clear previous coverage before new analysis;
- TOP/upper-body compatibility follows existing shoulder/hip semantics and does
  not require knees, ankles or feet;
- KIOSK CAMERA FINAL-STILL COVERAGE VERIFICATION DEFERRED.

KIOSK-5B does not implement Product Catalog, Try-On Max migration, another AI
provider, billing, API Gateway, RBAC, Organizations or Windows live pose
pipeline. Try-On Max may later be A/B tested for difficult layered or
fit-sensitive references, but it is not selected automatically in this phase.

Verification should include `flutter analyze`, targeted kiosk compatibility,
acquisition and Try-On tests, targeted backend kiosk Try-On tests, API
typecheck/build and shared package build. No APK or Windows build is required.

### KIOSK-6A SaaS-Controlled Kiosk Configuration

Implemented scope:

- per-device `KioskDeviceConfiguration` persistence with ordered
  `KioskDeviceConfigurationAsset` records and tracked Prisma migration;
- monotonic per-device configuration versions starting from bundled default
  version `1`;
- superadmin `GET`/`PUT`
  `/api/v1/admin/kiosks/:deviceId/configuration` protected by
  `KIOSKS_CONFIGURE`;
- device-authenticated `GET /api/v1/kiosk/configuration`;
- `session/me` and heartbeat version discovery through
  `latestConfigurationVersion` without returning the full configuration body;
- validated display, capture and experience configuration fields;
- validated HTTPS, uploaded object-storage or bundled presentation image/video
  references;
- SaaS presentation image/video upload intent API and Store/fleet web upload
  controls for static and slideshow kiosk presentation media;
- bundled SelfX default video fallback for newly connected kiosks, with
  Store-assigned kiosk playlists overriding it after Store media is saved;
- uploaded presentation video duration limited to 60 seconds, with bounded
  video and wallpaper slot counts;
- Flutter runtime configuration parsing, non-secret local cache, asset download
  before activation, stable asset-identity cache reuse and offline fallback to
  the last valid cache or bundled defaults;
- customer home presentation, capture countdown/sound settings and enabled
  garment intent category buttons use the active runtime configuration;
- operator Display settings show safe remote/cache/fallback sync status.

Explicitly not implemented:

- remote camera preference, pending stable certified hardware identifiers;
- Product Catalog, Shopify/WooCommerce sync, remote reboot/commands, OTA,
  premium audio asset distribution, deep telemetry, billing, Redis/BullMQ,
  API Gateway or provider changes.

Verification should include Prisma validation/generation, targeted backend
configuration tests, web typecheck/build, `flutter analyze` and targeted kiosk
runtime-configuration tests. APK and Windows builds are not required.

### KIOSK-6A.2 Portrait Camera Orientation & External Camera Calibration

Implemented scope:

- shared Flutter kiosk camera-orientation domain with Auto, 0, 90, 180 and
  270 degree modes;
- local operator Camera Settings control for physical camera mount
  calibration, available for connected cameras even when external-camera sensor
  orientation metadata is unavailable or unreliable;
- local persistence through non-sensitive kiosk settings storage;
- central camera-service resolver used by garment and model/person capture;
- aspect-ratio-preserving preview viewport with contained/letterboxed framing
  instead of fixed 16:9 stretching or crop-to-fill behavior;
- manual capture normalization for calibrated external cameras with a single
  reported normalization step;
- live-frame rotation metadata and TargetSubjectRegion normalized transforms
  for 0/90/180/270 degree coordinate spaces.

Explicitly not implemented:

- remote/SaaS camera orientation management, Product Catalog, FASHN/provider
  changes, RBAC, Organizations, API Gateway, release APK generation or native
  Android manifest changes.

Verification should include `flutter analyze`, targeted camera orientation
tests, `kiosk_camera_foundation_test.dart` and directly affected
capture/readiness tests. APK build is not required because Android native
configuration did not change.

### SELFX-DESIGN-SYSTEM-2 Premium Cross-Application Design System

Implemented scope:

- semantic web design tokens for SelfX primary `#FF7119`, hover, pressed,
  on-primary, surfaces, borders, text, status, radius and shadows;
- shadcn-compatible CSS variables map primary controls to SelfX orange;
- shadcn-compatible CSS variables aligned so `primary` maps to SelfX orange and
  `primary-foreground` maps to white;
- secondary/inactive button treatment remains light/white with dark text and
  neutral border;
- danger/destructive semantics remain red;
- Flutter kiosk tokens mirror the shared semantics without sharing CSS;
- kiosk primary/elevated/filled buttons use SelfX orange and white text;
- kiosk secondary/outlined buttons use white surface, dark text and neutral
  border;
- kiosk selected grouped controls use the same orange/white selected treatment;
- kiosk operator settings redesigned into Camera, Capture, Display, Audio,
  Diagnostics and System categories with responsive rail/tabs;
- normal camera UI prioritizes human-readable labels while raw hardware IDs
  live under diagnostics/hardware details;
- camera preview is bounded and aspect-ratio preserving;
- SELFX-DESIGN-CLEANUP-1 removes kiosk/Windows glassmorphism in favor of solid
  premium cards/buttons, neutral borders, restrained shadows and readable
  controls over wallpaper/slideshow imagery.

Explicitly not implemented:

- Organizations, Stores, Users, Roles, Permission matrix, RBAC backend changes,
  migrations, kiosk fleet management, device provisioning, CMS wallpaper sync,
  FASHN/provider changes, API Gateway, billing or premium sound asset
  generation.

Verification for this slice should include web UI package typecheck where Node
is available, directly affected web tests if practical, `flutter analyze` and
directly affected kiosk widget tests. Platform APK/Windows builds are not
required because this is a UI/theme-only change.

### Phase 4 / SELFX-UI-MIGRATION-1 Implementation Notes

Phase 4 was revised again by SELFX-UI-MIGRATION-1: shadcn/ui is now the primary
SelfX web UI/component framework. The approved hierarchy is:

```text
SelfX application UI
        ↓
@selfx/ui
        ↓
shadcn/ui primitives
        ↓
SelfX semantic tokens/components/wrappers
```

The current Shadcn-first implementation uses:

- shared shadcn/base UI primitives in `packages/ui/src/components`;
- SelfX shell, state, layout and card components in `packages/ui/src/selfx`;
- semantic CSS tokens in `packages/ui/src/styles/globals.css`;
- `#FF7119` mapped through `--selfx-primary`, with white
  `--selfx-on-primary` foreground;
- orange selected/active button semantics, white/dark/border secondary
  treatment and red destructive semantics.

Tailwind CSS remains installed for simple layout utilities, compatibility and
occasional application-specific spacing. It is not the primary component
system.

shadcn/ui is configured for the current npm-workspace monorepo with:

- app config: `frontend/web/components.json`;
- shared package config: `packages/ui/components.json`;
- shared design tokens and Tailwind entrypoint:
  `packages/ui/src/styles/globals.css`;
- Next PostCSS entrypoint: `frontend/web/postcss.config.mjs`;
- primary shadcn-derived primitives in `packages/ui/src/components`.

The current shadcn primitive set includes:

- Button;
- Input;
- Label;
- Card;
- Badge;
- Avatar;
- DropdownMenu;
- Sheet;
- Dialog;
- Separator;
- Skeleton;
- Tooltip;
- Breadcrumb.
- Alert;
- Textarea;
- Table.

New normal admin UI must use existing SelfX shadcn-based components first.
Mantine or another UI toolkit requires an explicit user request. Mantine
runtime usage and dependencies are retired from current SelfX web/UI source
after the Try-On Lab migration.

SELFX-UI-MIGRATION-1.1 current-screen status:

- `/`, `/login`, authenticated app shell/header/sidebar/account controls,
  `/app/dashboard`, placeholder module routes and organization/access state
  routes and `/app/try-on-lab` use Shadcn-first SelfX components and semantic
  tokens.
- `@selfx/ui` exposes public components and consumer types, including
  `SelfxNavItem`, through the package root. Frontend apps must not import
  private `@selfx/ui/selfx/*` source-tree paths.
- Kiosk screens continue to use Flutter-native SelfX theme semantics; Shadcn is
  not used in Flutter.
- Flutter adds reusable solid SelfX button semantics and applies them to
  customer home, operator reveal, operator PIN and premium CaptureScope
  selection surfaces without changing camera/capture business logic.

Initial authenticated shell routes live under:

```text
frontend/web/app/app
```

The Phase 4 shell includes normal workspace navigation placeholders and state
routes for no active organization, onboarding/pending activation, suspended
organization and forbidden access. These routes do not implement product,
store, staff, kiosk, analytics, integration, billing, Public API or platform
review business workflows.

Phase 4 page/layout standards foundation:

- layout primitives are implemented in `packages/ui/src/selfx/page-layout.tsx`;
- filter composition is implemented in `packages/ui/src/selfx/filter-bar.tsx`;
- card standards are implemented in `packages/ui/src/selfx/summary-card.tsx`;
- standard exports are available from `@selfx/ui`;
- `PageContainer` supports `wide`, `medium` and `form` width modes;
- standard page anatomy is `PageContainer` → `PageHeader` →
  `PageSection`/content;
- approved page archetypes are Dashboard, List, Detail, Form, Settings and
  Workflow pages;
- standard card patterns are `StatCard`, `SectionCard`, `SummaryCard`,
  `ActionCard` and `TableContainer`;
- future list pages should use `FilterBar` and `TableContainer` with explicit
  pagination/footer regions;
- future forms should use `FormPageContainer`, `FormSection` and `FormActions`;
- arbitrary per-page spacing systems, nested cards for page structure and
  generic fixed-height cards are not approved.

Frontend session awareness is implemented in `frontend/web/lib/session.tsx`.
The web app uses the existing Phase 2 staff/admin auth APIs, keeps access
tokens in React memory only, and relies on the existing HttpOnly refresh-cookie
architecture. The active organization selector uses `GET /api/v1/organizations`
for ACTIVE organizations available to the authenticated user and remains UI
state only.

Production web API traffic uses same-origin `/api/v1/*` requests from the
browser. `frontend/web/next.config.ts` owns a Next.js rewrite to the deployed
SelfX API through server-only `SELFX_API_UPSTREAM_URL`; browser code does not
receive this value. In production, removing `NEXT_PUBLIC_API_URL` and
`NEXT_PUBLIC_SELFX_API_BASE_URL` makes `frontend/web/lib/api.ts` use relative
same-origin requests. Local development may keep an explicit public localhost
API URL. The browser-facing wrapper in `frontend/web/lib/api.ts` must use
direct statically analyzable `process.env.NEXT_PUBLIC_API_URL`,
`process.env.NEXT_PUBLIC_SELFX_API_BASE_URL` and `process.env.NODE_ENV`
references rather than passing an indirect env object, while pure resolution
logic remains separately testable. Try-On Lab API helpers use the same routing
semantics and preserve multipart uploads.

`SessionProvider` still refreshes on mount so reload, direct URL and new-tab
entry restore sessions through the HttpOnly refresh cookie. The access token
remains in React memory only. Internal AppShell navigation uses a
provider-neutral navigation callback from `@selfx/web` into `@selfx/ui`; normal
left-clicks use Next.js client routing, while anchor hrefs remain available for
copy link, middle-click and modified-click behavior. This same-origin web proxy
is not an API Gateway, and tenant authorization remains in SelfX API.

AUTH-PERSISTENCE-FIX-1 completes the transparent renewal slice:

- protected web API clients use the shared `selfxApi` path, which invokes
  SessionProvider's single-flight refresh on recoverable access-token 401s;
- the original protected request is retried exactly once with the new access
  token;
- login, refresh and logout do not recursively refresh;
- terminal refresh failure clears the web session, while transient refresh
  failure remains a recoverable request error;
- kiosk heartbeat, runtime configuration, production Try-On and customer-upload
  flows use centralized device access renewal, refresh once on
  `DEVICE_TOKEN_EXPIRED` or first `DEVICE_TOKEN_INVALID`, and clear pairing only
  for authoritative terminal lifecycle states.

---

# 9. Phase 5 — Product & Catalog Domain

**Status:** PARTIAL

### Goal

Implement the normalized SelfX product model for garment and jewellery Try-On.

STORE-1 includes the native Store product management slice and the SelfX
platform default catalog slice. Store-scoped catalog products have name,
category, optional price, product URL, garment image and VTO-ready flags.
Platform default products are managed by Superadmin-capable platform users and
serve platform-owned kiosks plus Store fallback catalogs. Product variants,
product-store availability beyond the current Store owner, and commerce sync
remain planned.

Jewellery foundation adds `productVertical` and `jewelleryType` to the product
domain. `GARMENT` remains the default for existing catalog rows. `JEWELLERY`
products require `jewelleryType` (`RING`, `BRACELET`, `NECKLACE`, `EARRING`) so
future kiosk, Public API and Perfect Corp provider routing can make an explicit
decision without guessing from product images.

Store Try-On capabilities are Store-level business settings. A Store can enable
`GARMENT_TRY_ON`, `JEWELLERY_TRY_ON` or both, and assigned kiosks inherit that
capability list through runtime configuration. Kiosk-level configuration must
not decide which business verticals the Store offers.

Jewellery Try-On backend foundation adds a separate provider-neutral jewellery
adapter contract, a guarded live Perfect Corp adapter, Store capability
enforcement and production run metadata (`try_on_vertical`, `jewellery_type`).
The production kiosk Try-On run endpoint now accepts an explicit
`tryOnVertical` contract: garments keep the existing request shape, while
jewellery runs use `tryOnVertical=JEWELLERY` with `jewelleryImage` plus
`jewelleryType` or a typed jewellery catalog `productId`. The Public API uses
the same unified vertical contract: garment requests remain the default, while
jewellery requests send `tryOnVertical=JEWELLERY`, `jewelleryAssetId` and
`jewelleryType`. Live Perfect Corp execution uploads supported images through
provider-issued signed requests, chooses the explicit ring/bracelet/necklace/
earring 2D VTO route, submits an asynchronous task and maps polling outcomes to
provider-neutral SelfX status and error contracts. WebP input is normalized
server-side because Perfect Corp accepts JPEG/PNG for these routes.

### Implement

- products (native Store slice and platform default slice implemented)
- product variants
- product-store availability
- VTO eligibility/configuration
- product vertical and jewellery type validation
- native product management APIs (Store and platform default product
  list/create/update implemented)
- product list/detail web screens (Store and platform Products managers
  implemented)
- explicit garment/jewellery catalog sync actions on platform and Store product
  screens, with server-resolved kiosk scope, heartbeat discovery, cache bypass
  and per-device audit records (implemented)
- Store-level Try-On capability settings with kiosk runtime inheritance
- provider-neutral jewellery Try-On adapter foundation
- live Perfect Corp upload, task submission, polling and error normalization
- Perfect Corp input normalization with bounded person-photo upscaling and
  640-4096 pixel jewellery catalog image enforcement (implemented)
- Jewellery Lab input requirements, measured-resolution display and blocking
  undersized-image status before provider submission (implemented)
- shared production kiosk Try-On API contract for garments and jewellery
- shared configuration-driven Flutter kiosk presentation for garment and
  jewellery labels, icons, catalog mapping, actions and future guide/animation
  selection, preserving one reusable screen family (implemented)
- versioned provider-neutral jewellery person-capture requirements contract,
  shared resolver, selected-product kiosk endpoint and internal Lab endpoint
  (implemented)
- two-stage Flutter customer landing menu with orange/gold category cards,
  animated category-to-action transitions, reference-style action colors and
  capability-aware choices (implemented)
- jewellery Flutter kiosk routing: catalog selection resolves authenticated
  photo requirements and opens live capture; Mobile Upload opens the QR first,
  followed by preview, selection and item-specific photo revalidation. Preview
  and capture reuse garment styling without changing the garment flow;
  result/error replacement preserves camera versus phone input (implemented)
- jewellery person-image technical and semantic validation against the resolved
  capture requirements, with privacy-bounded MediaPipe evidence and provider
  blocking only for invalid files or failed required-region checks in the
  internal Lab; blur, recommended resolution, lighting and contrast do not
  block or prompt the customer (Lab slice implemented; production kiosk
  semantic validation pending)
- pagination/filter/search
- source type support

### Database Changes

Likely:

- products
- product_variants
- product_store_availability
- kiosk_try_on_runs vertical/jewellery metadata

### Tests

- tenant isolation
- store availability
- pagination
- bounded collection APIs with default page size 25 and standard maximum page size 100 unless explicitly documented otherwise
- product status/VTO eligibility
- unauthorized modifications

### Stop Condition

Organizations can manage VTO-ready products without Shopify/WooCommerce integration yet.

---

# 10. Phase 6 — Asset Storage & Upload Pipeline

**Status:** PLANNED

### Goal

Add secure image/media handling.

### Implement

- storage abstraction
- Cloudflare R2 adapter
- private bucket configuration
- signed upload URLs
- signed read URLs
- asset metadata
- file-size/type/signature validation
- original/derived asset distinction
- asset ownership invariants
- customer asset expiry metadata

### Database Changes

Implement:

- assets

### Tests

- unauthorized asset access denied
- upload authorization
- invalid file rejected
- customer asset expiry saved correctly
- product asset does not inherit 7-day retention automatically
- arbitrary orphaned sensitive assets cannot be created

### Stop Condition

SelfX can securely upload/store/retrieve product and customer media without Try-On generation.

---

# 11. Phase 7 — Core Try-On Domain

**Status:** PLANNED

### Goal

Create provider-neutral Try-On business entities and APIs.

### Implement

- Try-On sessions
- Try-On records
- canonical statuses
- person/garment/result asset relationships
- Try-On creation validation
- entitlement hook points
- minimal entitlement/quota decision-point design before real paid provider execution
- asynchronous API response
- Try-On status endpoint
- idempotent creation support
- durable consent records

### Database Changes

Implement:

- consent_records
- idempotency_records as needed for retry-sensitive Try-On creation
- tryon_sessions
- tryons

### Do Not Implement Yet

Real FASHN execution.

### Tests

- valid Try-On creation
- anonymous/customer flows
- tenant/store ownership
- idempotent request behavior
- same idempotency key with different fingerprint returns an idempotency conflict
- durable consent record is created without storing raw sensitive content
- invalid asset/product handling

### Stop Condition

SelfX can create and track a provider-neutral queued Try-On without calling an AI provider.

---

# 12. Phase 8 — Redis, BullMQ & Worker Foundation

**Status:** PLANNED

### Goal

Add reliable asynchronous execution.

### Implement

- managed/local Redis configuration
- BullMQ
- worker process
- Try-On orchestration queue
- job retry/backoff
- idempotent worker pattern
- graceful shutdown
- queue health checks
- durable DB/queue reconciliation design

### Tests

- queued job processed
- retryable failure retries
- duplicate job does not duplicate business effects
- worker restart recovery
- queue full/backpressure behavior

### Stop Condition

Background work is reliable before introducing paid AI calls.

---

# 13. Phase 9 — AI Provider Abstraction & FASHN Integration

**Status:** PLANNED

### Goal

Connect the first real VTO provider without coupling SelfX to it.

### Prerequisites

- Core Try-On records and provider-neutral state exist.
- Queue/worker foundation exists.
- A minimal entitlement/quota decision point exists before paid provider submission.
- The design supports atomic reservation before paid provider execution.
- Retries/provider attempts cannot double-count one customer generation.

### Implement

- provider interface
- FASHN adapter
- provider router
- `INTERACTIVE_STANDARD` generation profile
- FASHN v1.6 mapping
- provider attempt records
- provider error normalization
- provider webhook/poll reconciliation
- provider concurrency/rate control
- per-attempt latency/cost metadata
- enforcement of the minimal entitlement/quota gate before real provider execution

### Database Changes

Implement:

- provider_attempts
- entitlement/quota support only as minimally required before paid execution, without implementing the full subscription/billing UI

### Tests

- adapter unit tests with mocks
- provider routing
- retryable vs non-retryable error mapping
- provider-capacity queueing
- one active provider attempt per Try-On
- no client receives provider secrets
- quota/entitlement denial prevents paid provider submission
- provider retries do not double-count a customer generation

### Real Provider Verification

Run a small controlled FASHN smoke test only after mock-based tests pass.

### Stop Condition

One complete provider-neutral Try-On can successfully generate using FASHN.

---

# 14. Phase 10 — Customer Image Retention & Cleanup

**Status:** PLANNED

### Goal

Enforce the approved 7-day customer-image lifecycle.

### Implement

- cleanup worker
- expiry queries
- R2 deletion
- metadata update
- storage lifecycle safety-net configuration
- non-image history preservation

### Tests

- expired customer image deleted
- expired Try-On result deleted
- product garment image not deleted
- cleanup is idempotent
- deleted image cannot be accessed afterward

### Stop Condition

Customer image retention is automated and verifiable.

---

# 15. Phase 11 — Kiosk Device Backend

**Status:** PLANNED

### Goal

Implement kiosk registration, pairing, device sessions, health, and configuration.

### Implement

- kiosk records
- pairing codes
- device authorization/session
- token renewal/revocation
- heartbeat
- remote configuration
- basic remote commands
- version tracking
- kiosk APIs

### Database Changes

Implement:

- kiosks
- kiosk_pairing_codes
- kiosk_device_sessions
- kiosk_heartbeats
- kiosk_remote_commands

### Tests

- pair
- invalid/expired pairing code
- token renewal
- unpair
- revoked device
- heartbeat
- store/organization isolation

### Stop Condition

A kiosk device can securely pair and maintain a managed SelfX device session.

---

# 16. Phase 12 — Flutter Kiosk Application

**Status:** PLANNED

### Goal

Build the end-to-end kiosk customer Try-On experience.

### Implement

- Flutter kiosk project
- pairing screen
- secure device credential storage
- heartbeat
- remote config
- welcome/idle
- consent
- catalog browser
- customer capture
- physical garment capture
- upload
- queued/processing UI
- Try-On result
- retry/retake
- session cleanup
- offline/degraded behavior
- diagnostics

### Tests

- pairing
- camera flow
- session reset
- network failure
- Try-On recovery
- customer data cleanup
- unpair handling

### Stop Condition

A real kiosk can complete both approved Try-On scenarios safely.

---

# 17. Phase 13 — QR Handoff & Customer Continuation

**Status:** PLANNED

### Goal

Allow kiosk users to continue securely on their phone.

### Implement

- handoff token generation
- handoff validation
- QR rendering
- mobile web continuation page
- product link/details
- optional result display
- token expiry/revocation
- kiosk cleanup after finish

### Database Changes

Implement:

- handoff_tokens

### Tests

- valid token
- expired token
- reused token according to policy
- wrong tenant/context
- no raw customer data in QR

### Stop Condition

Customer can scan a kiosk QR and continue safely to product/merchant information.

---

# 18. Phase 14 — Customer Accounts & Saved History

**Status:** PLANNED

### Goal

Add global SelfX customer identity and saved Try-On history.

### Implement

- customers
- email OTP
- phone OTP
- Google
- Apple
- customer identities
- customer sessions
- anonymous-to-authenticated continuation
- Try-On history
- expired-image placeholder behavior

### Database Changes

Implement:

- customers
- customer_identities
- customer_sessions

### Tests

- each auth method
- secure account linking
- no unsafe automatic merge
- customer sees only their history
- expired images absent after retention window

### Stop Condition

Customers can authenticate and access their permitted SelfX history.

---

# 19. Phase 15 — Organization Web Dashboards

**Status:** PLANNED

### Goal

Complete operational organization/store management UI.

### Implement

- dashboard
- stores
- staff
- products
- kiosks
- Try-On activity
- analytics basics
- permission-aware navigation
- generated result access for authorized Store Managers only
- no original customer photo access for Store Managers

### Tests

- role-specific views
- store scoping
- result-access restrictions
- loading/empty/error states

### Stop Condition

Organization users can operate the core platform from the SelfX web dashboard.

---

# 20. Phase 16 — Usage, Entitlements & SaaS Subscription Layer

**Status:** PLANNED

### Goal

Implement SelfX-owned commercial controls without coupling them to one payment provider.

### Implement

- subscription state
- plan versions
- organization entitlements
- usage ledger
- usage idempotency
- quota reservation
- trial rules
- grace/suspension
- usage dashboard

This phase completes the commercial subscription/plan/billing-facing entitlement model.
It does not remove the requirement for a minimal entitlement/quota gate before paid AI execution in Phase 9.

### Database Changes

Implement:

- subscriptions
- plan_versions
- organization_entitlements
- usage_events
- optional usage aggregates

### Tests

- trial time/usage limits
- quota race conditions
- provider retry does not double-count customer usage
- suspension preserves data

### Stop Condition

SelfX can enforce commercial entitlements and usage independent of Stripe/Razorpay.

---

# 21. Phase 17 — Public API

**Status:** PLANNED

### Goal

Release the first external developer-facing SelfX integration surface.

### Implement

- scoped API keys
- API key creation/revocation
- Public API routes
- upload authorization
- Try-On creation/status
- optional catalog/product reference metadata for externally managed products
- usage endpoint where approved
- catalog-source and product-reference usage rollups for Public API and
  Developer Console visibility
- webhook endpoints
- webhook signing/retry/delivery tracking
- public OpenAPI documentation with a Public API-only machine-readable contract
- sandbox/production-ready credential model

### Database Changes

Implement:

- api_keys
- webhook_endpoints
- webhook_deliveries
- kiosk_try_on_runs product reference metadata columns

### Tests

- scope enforcement
- revoked key
- rate limit
- webhook signatures
- duplicate webhook handling
- product reference metadata persistence
- API backward compatibility
- Public API readiness smoke flow from credential inspection through upload,
  Try-On creation/status, result download, usage and webhook management

### Stop Condition

An external organization can integrate VTO without accessing internal admin APIs.

---

# 22. Phase 18 — Shopify Integration

**Status:** MANAGED APP LINKING FOUNDATION COMPLETE; END-TO-END APP PARTIAL

### Goal

Integrate SelfX with Shopify while leaving Shopify commerce intact.

INTEGRATIONS-1 creates the shared Store integration registry, plugin
credentials, integration event table and external product mapping table used by
both Shopify and WooCommerce. Plugin credentials can authenticate to SelfX with
`x-selfx-integration-token` or `Authorization: Bearer` and inspect their safe
Store/integration context at `GET /api/v1/integrations/me`. The shared one-way
catalog ingestion endpoint at `POST /api/v1/integrations/catalog/sync` accepts
incremental or full normalized product snapshots under the `catalog:sync`
scope. The initial read-only Shopify connector now queries all products and
variants through cursor pagination, normalizes them into this contract and
submits bounded full-snapshot batches. A snapshot is finalized only after all
pages were submitted, so a failed partial import cannot archive products that
were not reached. Shopify remains authoritative: synchronization changes only
SelfX's local Try-On reference data, preserves SelfX-owned VTO configuration,
rejects stale source updates and provides no Shopify write-back capability.
The Store dashboard now starts the Shopify authorization-code flow with only
`read_products`. SelfX validates callback HMAC and single-use state, stores
expiring offline access/refresh tokens encrypted at rest, refreshes tokens before
manual sync, and automatically starts the first full catalog sync. Shopify
product create/update/delete webhooks now use exact-body HMAC verification,
durable webhook-ID deduplication and the same shared catalog ingestion path.
Create/update notifications fetch the complete current product through the
read-only Admin API before importing it; deletes archive only the local SelfX
reference. App uninstall disconnects the integration, removes provider
credentials, revokes plugin credentials and archives imported local references.
The managed-app linking foundation now lets the Shopify app server create a
short-lived link session, lets an authorized merchant approve one active SelfX
Store and lets the app redeem the approval once for a generated
`catalog:sync` credential. Link tokens are stored only as hashes, the generated
credential is returned once, and database constraints prevent one Shopify
account from being linked to multiple SelfX Stores. The embedded app now uses
that protocol, encrypts pending and redeemed credentials in its server-side
database, automatically checks for approval, starts the initial read-only
catalog sync and reports synchronization totals. Scheduled reconciliation,
disconnect/relink controls and the complete storefront Try-On runtime remain
planned. A Theme App Extension block exists as an initial storefront surface but
is not yet connected to the complete production Try-On flow.

### Implement

- installable Shopify app (SelfX authorization/callback side implemented;
  Shopify CLI scaffold and Theme App Extension exist; managed linking UI and
  deployment configuration remain)
- authorization/install flow (implemented with read-only expiring offline
  credentials)
- managed app-to-Store link sessions (backend create, Store approval and
  one-time redemption implemented)
- embedded Shopify connection UI, encrypted app credential persistence and
  initial catalog sync (implemented)
- integration record (foundation implemented)
- integration credentials (foundation implemented)
- plugin token authentication (foundation implemented)
- initial catalog sync (read-only Shopify connector and shared ingestion
  endpoint implemented)
- product/variant mapping (Shopify normalization and shared one-way mapping
  implemented)
- product webhooks (implemented with signed, retry-safe incremental sync)
- app uninstall webhook (implemented with credential cleanup and local catalog
  archival)
- privacy webhook ingress plus `customers/data_request`, `customers/redact`
  and `shop/redact` handling (implemented with exact-body forwarding,
  independent HMAC verification, durable deduplication, no customer payload
  persistence and targeted Shopify-data cleanup that preserves the SelfX Store)
- reconciliation
- VTO eligibility management (Store-scoped bulk enable/disable for imported
  products implemented; active, imaged products can be enabled together)
- Theme App Extension
- customer Try-On UI

### Database Changes

Implement/refine:

- integrations (foundation implemented)
- integration_credentials (foundation implemented)
- integration_events (foundation implemented)
- external_product_mappings (foundation implemented)
- shopify_link_sessions (managed app linking foundation implemented)

### Tests

- install/uninstall
- managed link expiry, one-time redemption and Store isolation (implemented)
- product create/update/delete sync (implemented)
- webhook authenticity and duplicate-delivery handling (implemented)
- missed-webhook reconciliation
- merchant tenant isolation
- Shopify checkout remains unchanged

### Stop Condition

A Shopify merchant can install SelfX and enable Try-On on selected products.

---

# 23. Phase 19 — WooCommerce Integration

**Status:** CORE IMPLEMENTED; PUBLIC PLUGIN DISTRIBUTION AND LIVE MERCHANT VERIFICATION PENDING

### Goal

Integrate SelfX with WooCommerce using a dedicated plugin.

WooCommerce uses the same INTEGRATIONS-1 foundation as Shopify. The dedicated
WordPress plugin uses a short-lived website proof and signed-in Store approval
to receive a Store-bound credential server-to-server. Existing manual plugin
tokens remain supported. It inspects safe Store context and the shared
plan/credit summary, then sends incremental or full snapshots to the one-way
catalog endpoint. WordPress hooks and scheduled reconciliation deliver updates.
The plugin package and storefront Try-On button are implemented. WooCommerce
remains the commerce source of truth and owns cart/checkout. Public plugin
directory distribution and live merchant verification remain separate rollout
tasks; signed external webhooks are not required for the current local hooks.

### Implement

- WordPress/WooCommerce plugin and installable ZIP (implemented)
- plugin-first sign-in/signup, Store approval and credential exchange (implemented)
- shared Store plan/credit or pay-as-you-go status (implemented)
- one-way product sync, external mappings and reconciliation (implemented)
- Store-scoped VTO eligibility and storefront Try-On UI (implemented)
- public plugin distribution and live merchant validation (rollout work)

### Tests

- connect/disconnect
- authentication failure
- product synchronization
- webhook signatures
- retry/reconciliation
- WooCommerce checkout remains unchanged

### Stop Condition

A WooCommerce merchant can install the plugin and enable SelfX Try-On.

---

# 24. Phase 20 — Customer Flutter Mobile Application

**Status:** PLANNED

### Goal

Build the dedicated customer mobile experience after core APIs are stable.

### Implement

- Flutter customer app
- customer login
- product browsing where applicable
- Try-On
- image capture/upload
- result
- saved history
- merchant deep-link/product continuation
- secure token storage
- SelfX design language

### Stop Condition

Customers can use SelfX Try-On and history from a personal mobile device.

---

# 25. Phase 21 — SelfX Support, Impersonation & Platform Operations

**Status:** PLANNED

### Goal

Complete controlled operational support tools.

### Implement

- SelfX platform dashboard
- organization support view
- impersonation sessions
- visible impersonation banner
- audit records and audit review UI, building on the earlier audit foundation
- AI provider operational view
- integration health
- system health

### Database Changes

Implement/refine:

- audit_logs
- impersonation_sessions

### Tests

- permission checks
- audit actor/effective context
- auth-session binding, logout termination and expiry handling
- secret hiding
- tenant isolation

### Stop Condition

SelfX support can diagnose customer issues safely without bypassing audit/security boundaries.

---

# 26. Phase 22 — Billing Provider Integration

**Status:** PLANNED / OPTIONAL FOR INITIAL SALES

### Goal

Connect a payment processor only when SelfX business operations require automated SaaS billing.

### Possible Providers

- Razorpay
- Stripe
- another approved provider
- manual enterprise billing

### Implement When Needed

- billing-provider adapter
- checkout/subscription creation
- signed billing webhooks
- idempotent provider event handling
- invoice/payment management
- SelfX canonical subscription updates

### Important Boundary

This phase is for **organization → SelfX SaaS billing**.

It is not customer garment checkout.

### Stop Condition

Chosen provider updates SelfX subscription state reliably without becoming the sole entitlement source.

---

# 27. Phase 23 — Production Hardening

**Status:** PLANNED

### Goal

Prepare the system for serious production usage.

### Implement / Validate

- staging/production isolation
- CI/CD
- migration gates
- backup/PITR
- restore test
- health/readiness
- structured logs
- error monitoring
- operational metrics
- provider health
- queue alerts
- rate limits
- security headers
- dependency scanning
- load testing
- query/index review
- N+1 audit
- secret-management review
- customer-retention verification
- rollback procedure

### Stop Condition

Production readiness checklist passes and known P0/P1 security/reliability issues are resolved.

### Boundary

Final production hardening is not the first time basic safeguards appear.
Earlier phases must already include the safeguards relevant to their scope, such as lint, typecheck, build validation, migration validation when migrations exist, secrets discipline, request/correlation IDs when API work begins, basic structured logging, sensitive endpoint rate limiting, tenant isolation tests, health/readiness checks, and security-aware error handling.
This phase focuses on deeper production work such as load/stress testing, backup/restore drills, advanced alerts, capacity planning, rollback validation, query/index tuning at scale, provider failure drills, and full operational readiness review.

### API Readiness Checkpoint

The API maintains separate operational endpoints:

- `/health` is process/application liveness and remains DB-independent.
- `/ready` is core API readiness and currently probes PostgreSQL with a minimal
  connectivity query.
- PostgreSQL readiness failure returns HTTP 503 with sanitized output.
- FASHN, Redis, Shopify, WooCommerce, email and other external dependencies do
  not automatically affect `/ready`; provider/integration health belongs to
  separate diagnostics unless a dependency becomes required for core API
  traffic.
- Railway currently keeps deployment healthchecks on `/health`; `/ready`
  remains the PostgreSQL readiness probe and is not the Railway deployment
  healthcheck path for now.
- Railway production API deployments must listen on Railway's injected `PORT`
  and bind to `0.0.0.0`. `API_PORT` remains the local SelfX development
  override/fallback before the final `3001` default.
- A previous Railway deployment healthcheck failed because the API ignored
  Railway `PORT`, so `/health` could not reach the NestJS process on the port
  Railway expected.
- Railway `@selfx/web` builds should use the root `npm run build:web` command
  instead of `npm run build --workspace=@selfx/web`. The root command lets
  Turborepo build internal workspace dependencies first, including compiling
  `@selfx/shared` to `dist` before Next.js builds `@selfx/web`; `@selfx/ui`
  participates through the workspace graph where applicable.
- The web Railway Start Command remains `npm run start --workspace=@selfx/web`.
  Frontend deployment remains pending until the Railway clean build succeeds
  with the dependency-aware command.
- For production web session recovery, Railway `@selfx/web` must add
  `SELFX_API_UPSTREAM_URL=https://selfxapi-production.up.railway.app` as a
  server-only variable and remove `NEXT_PUBLIC_API_URL` and
  `NEXT_PUBLIC_SELFX_API_BASE_URL` when they point at the backend host.
  Railway `@selfx/api` should keep exact `CORS_ORIGINS` for the web origin,
  keep `COOKIE_SECURE=true`, temporarily leave current cookie SameSite config
  until same-origin proxying is verified, then return `COOKIE_SAME_SITE=lax`
  once login and refresh are proven to use the web origin. Keep `COOKIE_DOMAIN`
  unset. Production verification must confirm login and refresh requests use the
  web origin, no browser request falls back to `http://localhost:3001` or the
  API Railway host, refresh includes a Cookie header and returns HTTP 200,
  sidebar navigation does not reload the document, F5/direct URL/new tab restore
  the session, and logout clears it.
- First production platform administration is initialized manually with
  `npm run production:bootstrap-admin` after the API build exists in the target
  production environment. Operators must temporarily set the required
  production bootstrap variables, run the command once, remove the bootstrap
  gates and temporary credential variables from Railway, apply the variable
  removal as needed, and verify normal frontend login. The command remains safe
  on later attempts because the empty-database invariant and exact-admin retry
  check prevent creating another first admin.

---

# 28. Phase Dependency Summary

Recommended order:

```text
Repository Foundation
        ↓
Database / Prisma
        ↓
Authentication
        ↓
Tenancy / RBAC
        ↓
Design System
        ↓
Products
        ↓
Storage
        ↓
Try-On Domain
        ↓
Minimal Entitlement / Quota Gate
        ↓
Queues / Workers
        ↓
FASHN
        ↓
Retention
        ↓
Kiosk Backend
        ↓
Kiosk App
        ↓
QR Handoff
        ↓
Customer Accounts
        ↓
Organization Dashboard
        ↓
Usage / Entitlements
        ↓
Public API
        ↓
Shopify
        ↓
WooCommerce
        ↓
Mobile App
        ↓
Support / Operations
        ↓
Billing Automation if needed
        ↓
Production Hardening
```

Some later phases may overlap once the foundation is stable, but no phase should violate its dependencies.

---

# 29. Per-Phase Coding Agent Procedure

When Codex is asked to implement a phase, it should:

1. read `AGENTS.md`;
2. read the applicable sections of all six project documents;
3. inspect the existing repository;
4. summarize current state;
5. identify exact files/modules to change;
6. identify database migration needs;
7. identify API/OpenAPI impact;
8. identify tenant/security implications;
9. identify audit/logging implications;
10. identify pagination/idempotency implications for APIs;
11. implement only the approved phase;
12. add/update tests;
13. run lint/typecheck/tests/build as applicable;
14. report completed work;
15. report any unresolved conflicts;
16. stop before the next phase.

Codex must not silently implement future phases.

---

# 30. Migration Procedure During Implementation

For every database-changing phase:

```text
Update logical schema document if needed
        ↓
Update schema.prisma
        ↓
Generate new migration
        ↓
Review migration SQL
        ↓
Apply to local/test DB
        ↓
Run tests
        ↓
Validate clean DB migration history
        ↓
Deploy through controlled migration process
```

Already-applied production migration files should not normally be rewritten.

---

# 31. Change Management

This implementation plan may change.

When requirements change:

1. identify affected phases;
2. update relevant living documents;
3. determine whether completed code/schema needs migration;
4. add or revise implementation tasks;
5. preserve deployed migration history;
6. add regression tests;
7. continue from the revised approved baseline.

A completed phase does not mean its code can never change.

It means the phase's original acceptance criteria were satisfied at that point in time.

---

# 32. Initial Build Priority

The first actual implementation work should focus on:

1. repository scaffolding;
2. database/migration foundation;
3. early audit foundation as soon as auditable actions appear;
4. authentication;
5. multi-tenancy/RBAC;
6. product/storage/Try-On foundations;
7. minimal entitlement/quota gate before paid provider execution;
8. asynchronous worker architecture;
9. first real FASHN generation;
10. kiosk backend and kiosk application.

Shopify, WooCommerce, Public API, and mobile should not block proving the core kiosk Try-On product.

---

# 33. First MVP Completion Target

The first meaningful kiosk MVP should be considered complete when:

- organization/store structure exists;
- staff/admin can manage required store/product/kiosk configuration;
- kiosk can pair securely;
- kiosk can browse/select a garment;
- kiosk can capture a customer;
- kiosk can capture a physical garment where enabled;
- customer consent is recorded;
- Try-On is queued asynchronously;
- FASHN v1.6 generates a result through the SelfX provider layer;
- provider capacity overflow queues safely;
- customer sees the result;
- customer can reuse the same photo for another garment in-session;
- QR handoff works;
- customer session is cleared;
- customer images/results follow the 7-day retention rule;
- usage is measurable;
- tenant isolation tests pass;
- critical logs/health checks exist.

This MVP does not require:

- native customer checkout;
- Shopify;
- WooCommerce;
- customer mobile app;
- Google fallback;
- custom SelfX AI model;
- automated SaaS payment processing.

---

# 34. Status

**Implementation Plan v1.0 — ACTIVE BASELINE**

This is a living roadmap.

It may be revised as the product evolves, but implementation must always follow the latest approved baseline and preserve migration, security, API, and tenant-isolation discipline.
# Customer Mobile Payments implementation (2026-10-29)

For CUSTOMER-MOBILE-18, configure the SelfX-owned PhonePe v3 Dynamic QR account in Mobile Payments. The API must have `SELFX_PAYMENT_ENCRYPTION_KEY`, `SELFX_PAYMENT_CALLBACK_BASE_URL`, a PhonePe-confirmed `SELFX_PHONEPE_PRODUCTION_BASE_URL`, and `SELFX_MOBILE_PHONEPE_ENABLED=true` only after sandbox/merchant acceptance. Verify a small live purchase by each installed-app path and by shared QR, including expiry, callback/status reconciliation, exact amount and a single grant to the initiating customer. A shareable UPI URI is not a separate PhonePe hosted Payment Link product.

Deploy the Mobile Plans catalog migration before the mobile payment migration and API. Configure the SelfX PhonePe production account in Platform Settings > Mobile Payments, then enable `SELFX_MOBILE_PHONEPE_ENABLED=true` after validating provider checkout and status against the merchant account. Deploy web admin and distribute a rebuilt direct APK. Verify an actual small payment, UPI app and QR checkout, pending/retry behavior, exact-amount rejection, one credit grant per paid order, trial/paid/Store separation, monthly expiry, failed Try-On release and account deletion behavior before production rollout. No real payment or production deployment is part of source implementation.

### Merchant self-service plans and review remediation (2026-11-26)

The user explicitly authorized shared merchant plan selection, Shopify Billing API approval, existing SelfX-owned PhonePe payments, monthly metered settlement and pausing overdue usage. Validate Store authorization, impersonation denial, duplicate/concurrent requests, provider identity/amount checks, frozen quotes, scheduled activation, one-time trials, invoice finalization and recovery. Preserve existing manual subscriptions and personal mobile/shopping payments. Apply the additive migration before matched API, web and Shopify deployment; install the rebuilt WooCommerce plugin. Feature gates remain disabled until appropriate live acceptance. Verify native Shopify upgrade/downgrade/decline/cancellation and charge history plus real PhonePe QR/payment/callback/settlement before enabling public billing or resubmitting. See STORE-PLAN-SELECTION-IMPLEMENTATION-REPORT.md for files, checks and rollout limits.

### Shopify review issues 2 and 3 recovery (2026-11-26)
Validate retained ownership, explicit reapproval, duplicate completion, delayed uninstall fencing, unchanged catalog recovery, current-installation billing verification and storefront launch gating. Apply the historical repair after earlier migrations; back up local data first. Deploy matched API, embedded app and theme extension, then verify uninstall/reinstall, accept/decline, Shopify charge history and a completed customer Try-On on the review Store before resubmission. See SHOPIFY-REVIEW-RECOVERY-IMPLEMENTATION-REPORT.md for local database and validation evidence.


### STORE-CREDITS-2 — Authorized merchant billing transition (2026-11-26)

Implement explicit purchase contracts and the additive migration, central non-expiring wallet/reservations, verified Shopify one-time purchases and legacy recurring retirement, immediate PhonePe credit purchases, independent PAYG consent/settlement, and corresponding merchant/Shopify/WooCommerce presentation. Verify frozen terms, repeated and concurrent callbacks, repeated same-pack buying, preserved old balances/trial identity, cross-Store restrictions, last-credit concurrency, failed-generation release, prepaid-before-PAYG, caps, overdue usage, cancellation and reinstall. Apply local migrations after backup; production rollout requires migration plus API/app/web deployment and live approval/decline verification. Personal mobile payment/expiry rules and kiosk rental collection are outside this slice.

### Android kiosk Live Try-On pilot (2026-12-19)

Add the Store module gate, device-authenticated session API, and Android WebView
live screen with dedicated
consent and configured countdown. Apply migration
`20261219000000_kiosk_live_try_on` before the matched API and kiosk build.
Verify Store/device/product isolation, expired links, insufficient credits,
camera selection, WebView camera permission, processed preview, result catalog
and countdown on certified Android kiosk hardware. Verify local processed-video
replay and still-frame fallback on the installed WebView. The kiosk does not
offer live-session downloads.
Windows retains the existing static flow. Provider credit/accounting policy
beyond the provider's insufficient-credit response is a separate rollout gate.

### Kiosk module plan selection (2026-12-19)

Expose four separate module features in each plan editor. Apply
`20261219010000_kiosk_module_plan_features` before the matching API and web
release so existing kiosk plans and subscription snapshots retain Garment and
Jewellery access. Verify independent plan checkboxes, Store eligibility and
selection of one or two modules, plus kiosk configuration after a plan change.
### PHOTO-BOOTH-LIBRARY — Shared editable kiosk presets (2026-12-22)

Deploy the Photo Booth preset migration and API, then run
`npm run photo-booth:sync-default-presets --workspace=@selfx/api` to upload and
publish all current defaults. The APK bundles 12 or more presets per category;
the remaining defaults and future additions arrive through the online
catalogue. Deploy the web Photo Booth Library and grant the view/manage
Platform permissions to designated users. Kiosks cache published thumbnails
while retaining bundled presets for offline startup. Verify create/edit/draft/publish/archive,
permission denial, thumbnail validation, server-side prompt resolution, Store
module/plan gating, online refresh and offline cached/default browsing before
rolling out. A new APK is only needed later to receive kiosk client changes;
this source implementation does not build or deploy it.

\n
