# Shared branding, Store header and image loading

Use the approved design. Preserve existing product-details work and pending themes.
No push, deployment or production migration is authorized by this implementation.

1. Reuse Organization.settings and PlatformSetting for owned logo references.
   Validate/normalize bounded uploads, recheck protected Superadmin/Store authority,
   audit changes and clean replaced objects through the existing deletion queue.
   Expose only safe logo reads with Store -> platform -> bundled fallback.
2. Add uploads in platform and Store General settings; share runtime branding
   context across web logos and scoped dashboards and mobile default/logo headers.
3. Replace duplicate Store header with Back / logo / Share, then Store / Follow.
   Use native sharing and an authenticated app Store link, preserving login gates.
4. Bound catalog image downloads, disk/memory caching and decode dimensions.
   Deduplicate reads, retain cache identity across signed URLs and preload nearby
   rows. Keep sensitive customer images outside this catalog-only cache.
5. Run focused API/web/mobile tests, types/analysis and review header renders.
   Record limits, including native device sharing and real object storage checks.

Follow-up: the user authorized publishing these changes to GitHub on 2026-12-15,
with unrelated theme/design work kept local. Deployment remains separate.
