# Runtime branding and catalog image loading

Superadmin General settings owns the platform default logo. Store General settings
owns the merchant logo and Store name used across its dashboard, mobile Store page
and online store. Fallback order is Store logo, platform logo, bundled SelfX.
Existing Storefront logos remain usable until General settings branding is
explicitly configured. No schema migration or new dependency is required. App
launch icons and native splash assets stay bundled.

The API accepts PNG/JPEG/WebP up to 2 MB, checks decoded type/dimensions, strips
metadata and normalizes to WebP (inside 1024 x 512). Store view/update permission and
current session/impersonation scope are enforced; only Superadmin changes platform
defaults. Writes recheck authority in the transaction and record the actual actor.
Existing JSON settings are preserved. Replaced logos use the existing object
deletion queue and active references prevent removal. Public reads return logo
URLs and a version, never raw object keys or private settings.

Mobile Store header: Back, logo and Share; Store name and Follow below. Catalog,
models, photo upload, favourites and Try-On actions retain their behavior. Shared
links use selfx://app/stores/<Store UUID> for the installed app, respect account
setup/sign-in and do not create a Store QR visit or change credit sponsorship.
Browser landing pages and app-store installation fallback are outside this slice.

Public catalog garments have their own bounded byte cache: 24 MB / 64 items in
memory, 64 MB / 160 items on native temporary disk, seven-day idle expiry, three
concurrent downloads, nearby-row preloading and a 16 MB per-image download limit.
Web uses the bounded memory cache. Identity is based on product and asset version,
so a new signed URL does not redownload the same image. Changed assets invalidate
identity. Images decode to the displayed pixel width, capped at 1600; failed image
decoding evicts bytes for a later retry. Sensitive person/result images never enter
this cache. Downloads still use the source catalog file; this does not create a
server thumbnail pipeline or promise instant loading on a slow network.

Deployment requires updated API, dashboard web build and mobile app build. Deployment is separate from the authorized follow-up GitHub push. Physical Android/iOS sharing, link opening and real
object-storage uploads still need device/environment verification.

## Changed files

Created backend `platform/branding.service.ts`, `branding.controller.ts`,
`branding.module.ts` and three focused test files; web `branding-logo-editor.tsx`,
`runtime-branding.tsx` and `branding.test.tsx`; UI `selfx/branding.tsx`; mobile
`services/customer_branding.dart`, `customer_store_links.dart`,
`customer_catalog_images.dart`, the three `catalog_image_disk` files and cache tests.

Edited the API customer discovery/module, RBAC module and Store purge cleanup;
web providers, authenticated shell, default-logo component, signup/public handoff
logos, platform settings and existing Store General settings; shared UI exports
and logo; mobile app, shell, logo, catalog/images and associated tests. The
product-model/details work is included; unrelated theme/design work remains local.

## Verification (2026-12-15)

- 27 API tests: logo format/ownership/rollback, multipart and permission boundaries,
  plus existing discovery HTTP checks.
- 32 web tests: logo upload/removal/fallback and dashboard shell regressions.
- 51 mobile tests across the focused catalog/details/cache and app suites.
- Opt-in mobile render review passed and Store header screenshot was inspected.
- Android `:app:compileDebugKotlin` passed after fetching the missing embedding JAR.
- API TypeScript passes. Mobile analyzer passes the affected files.
- Full web TypeScript remains blocked by four existing diagnostics in online
  Store homepage settings, the Roles test and Vastra homepage; no new diagnostics.
- Test fixtures now use current screen copy and existing Back navigation behavior;
  production Back and impersonation behavior were preserved.

Physical-device sharing/link opening, iOS compilation and real object-storage
uploads are not verified here. Update API + dashboard + mobile together; no
migration is required. The follow-up GitHub push is authorized; deployment is separate.

For the GitHub slice, Store logo settings are also integrated into the existing
Store Settings page. The pending Online Store navigation/General-settings redesign
remains local, including its logo-editor integration.
