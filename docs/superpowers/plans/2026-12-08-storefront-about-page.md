# About Us: first Store page

Approved scope: one About Us page per Store, exposed under Online Store > Pages.
Introduction/banner, optional story, image/text craft section, values, founder/team,
and CTA sections. Allow image uploads/HTTPS URLs, order/visibility, SEO title and
description, and menu links. Empty optional content stays hidden. Reuse each
theme's header/footer, typography, palette and shapes. No additional page types.

1. Extend bounded StorefrontContent JSON and DTOs; default older content safely,
   preserve About when older collection/menu clients save, validate same-Store
   images/collection targets, and retain optimistic version/audit/permissions.
2. Enable Pages and add the About editor with existing UI, upload, loading and
   toast patterns. Save all content atomically and preserve failed edits.
3. Add a shared About renderer and visible-page menu destination across four
   themes, including hidden/missing page handling and document SEO metadata.
4. Verify strict DTO validation, ownership, old-client preservation, editor saves,
   theme rendering, visibility and layout. Build/restart the local API and smoke
   check save/read with rollback. No new table/migration, publishing or deploy.
