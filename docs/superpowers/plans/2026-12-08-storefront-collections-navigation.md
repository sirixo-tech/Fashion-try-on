# Shared Store collections, navigation and footer

Approved scope: activate Collections and Navigation inside Online Store. One Store owns
its ordered collections, reusable two-level menus, header/footer assignments and footer
copy/social links. All four themes consume these values and retain their own styling.
Pages and full product detail/checkout remain outside this slice; menu destinations use
Home, collections, current Store products and HTTPS external links.

1. Add one versioned `StorefrontContent` row with bounded collections/menu/footer JSON,
   Store foreign key, same-Store product/asset validation, audit and purge support.
   Verify DTO limits, safe URLs, tenant checks, optimistic concurrency and signing.
2. Add Collections and Navigation dashboard screens using existing session, Store RBAC,
   product search, upload flow and shared UI. Verify creation, ordering, nested links,
   assignments, visibility, save toast and failed-save draft preservation.
3. Add shared menu/footer behavior and collection browsing to all four renderers.
   Verify real links, hidden collections, desktop/mobile layouts and theme persistence.
4. Apply only the additive local migration, generate Prisma client, build local API,
   run focused tests/lint/type checks, and inspect representative layouts. No publishing.
