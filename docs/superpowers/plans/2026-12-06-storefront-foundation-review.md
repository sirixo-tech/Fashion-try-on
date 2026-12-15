# Frontkit storefront foundation review and implementation plan

Status: review only. This document proposes the next implementation; it does not enable storefronts or approve production publication.

**Goal:** Adapt one Frontkit theme into a Store-owned, customizable public catalog, preserving its visual identity and using the central SelfX backend.

**Architecture:** A separate Next.js storefront application consumes narrow public SelfX APIs. Merchant editing remains in the existing dashboard and uses its selected Store context and permission system. Theme rendering owns presentation; catalog, stock and later commerce remain backend responsibilities.

**Tech stack:** Existing SelfX NestJS/Prisma backend and Next.js dashboard; Frontkit React/Next.js, Base UI-based shadcn components and Tailwind 4 for the isolated theme. Do not upgrade the dashboard to match the starter merely to reuse a theme.

**Spec inputs:** The storefront discussion in this session; `docs/01-PRD.md` through `docs/06-IMPLEMENTATION-PLAN.md`; repository `AGENTS.md`. Update the relevant six documents together when implementation scope is approved. Follow the repository's inline workflow; this plan grants no permission for agents, commits, branches, deployment or publication.

## Reviewed source and reproducibility

- Repository: https://github.com/thefrontkit/nextjs-ecommerce-starter
- Exact revision: `4184f429a88d77691963c20822a4c244d1a1aa3d`.
- Archive: https://codeload.github.com/thefrontkit/nextjs-ecommerce-starter/zip/4184f429a88d77691963c20822a4c244d1a1aa3d
- ZIP SHA-256: `956A056517EBF7C798D2C9544A35045C1612A0EE0AB6ADD802EF54D322D39CEA`.
- Review root: `tmp/frontkit-review-4184f429/` (already ignored by the repository's existing `tmp/` rule).
- Extracted source: `tmp/frontkit-review-4184f429/nextjs-ecommerce-starter-4184f429a88d77691963c20822a4c244d1a1aa3d/`.
- MIT copyright: 2026 thefrontkit. Retain the upstream LICENSE and notices when adopting code; private modifications are permitted. Demo imagery and merchant content require their own appropriate rights.
- Source obtained as a pinned archive, without creating a branch/worktree or importing it into npm workspaces.
- Installed runtime detected: Node 24.14.1, npm 11.11.0. Starter declares Next 16.1.6 and React 19.2.3; SelfX web declares Next ^15.4.6 and React ^19.1.1.

## Preliminary decision

Keep Frontkit as the first-theme candidate. It supplies useful presentation components, but its demo behaviour must not become the production contract. Preserve the original buttons, cards, typography and layouts. Keep theme CSS, providers and controls isolated from the SelfX dashboard. Visual approval remains pending a working browser review.

## Source review findings

| Finding | Evidence in pinned starter | Required treatment |
| --- | --- | --- |
| Ordinary root scripts/configuration | `package.json`, `next.config.ts`, `postcss.config.mjs` | No obfuscated loader found in the inspected source. This is not a complete security certification. |
| Packages originate from npm registry | `package-lock.json` | Install with lifecycle scripts disabled during review. Lockfile flags install scripts for `sharp` and `unrs-resolver`; inspect requirements before enabling any. |
| Catalog is seeded | `data/seed.ts` and imports throughout pages/header | Replace with public, Store-scoped API data; never expose authenticated admin/kiosk credentials. |
| Cart begins with demo items | `context/cart-context.tsx`, `useState(seedCartItems)` | Real visitors begin with an empty cart. Cart is outside the first public-catalog milestone. |
| Variant choices are lost | `pdp-client.tsx`, `pdp-actions.tsx`, `cart-context.tsx` | Cart merges by product ID and creates empty `selectedVariants`; real cart lines must use SelfX variant IDs and backend-resolved prices. |
| Demo money calculations | `app/(storefront)/cart/page.tsx`, `order-summary.tsx` | Replace hardcoded dollars, 8% tax, shipping threshold/charge and promo logic with Store currency and backend amounts. |
| Currency selector only changes its label | `components/layout/currency-selector.tsx` | Display the Store currency in milestone one; do not advertise functioning currency conversion. |
| Paid-kit links appear in shopping controls | Header, footer, mini-cart, cart checkout and compare UI | Remove promotional links from adopted theme; retain legal notices separately. Omit unavailable controls until their SelfX flow exists. |
| Claims and actions are sample content | Delivery estimate/ZIP button, 30-day returns, reviews, UGC, question/stock notification toasts | Do not publish invented reviews, promises or successful submissions without working services and merchant content. |
| Deals timer resets to next midnight | `deals-countdown.tsx` | Omit until a real promotion with a fixed expiry exists. Its time-dependent initial rendering also needs hydration testing. |
| Desktop category submenu is hover-driven | `store-header.tsx`, `onMouseEnter/onMouseLeave` | Add equivalent keyboard/touch operation while preserving appearance; verify focus and Escape behaviour. |
| Color buttons do not expose selection state | `pdp-client.tsx` | Expose selected state semantically and verify focus/contrast without redesigning the controls. |
| Metadata claims absent product capabilities | `app/layout.tsx` | Replace starter/31-screen copy with Store-specific titles and descriptions; add canonical URLs and sitemap deliberately. |
| Site-wide theme CSS and theme provider | `app/globals.css`, `app/layout.tsx` | Keep out of dashboard globals; changing theme must not alter the SelfX dashboard. |
| Invalid product/category slugs stream a 404 fallback with HTTP 200 | Local production server requests to `/products/not-a-real-product` and `/categories/not-a-real-category` | Ensure SelfX public routes return a true 404 for absent/unpublished resources and test search-engine behavior. |

## Existing SelfX integration map

| Existing boundary | Reuse / constraint |
| --- | --- |
| `frontend/web/lib/current-store.ts` | Merchant selected Store comes from `/api/v1/organizations/current-store`; use `/app/online-store` for normal merchant routes. |
| `frontend/web/components/authenticated-shell.tsx` | Add Online Store navigation only after Store context resolves and permissions allow it. |
| `frontend/web/lib/navigation-access.ts` | Centralized navigation visibility. Add matching tests; visibility never replaces backend authorization. |
| `backend/api/src/stores/admin-stores.controller.ts` and `.service.ts` | Existing authenticated Store product administration. Keep these endpoints authenticated; create a separate public projection. |
| `backend/api/src/catalog/catalog.service.ts` and `kiosk-catalog.controller.ts` | Existing device catalog is VTO/device scoped. Do not make kiosk APIs anonymous or require `vtoEnabled` for ordinary storefront product visibility. |
| `backend/database/prisma/schema.prisma` | Product belongs to the historic Organization tenant row. Reuse Product, ProductCategory, ProductStockSettings and ProductVariant identities; do not duplicate catalog/stock. |
| `backend/api/src/commerce/` and `backend/api/src/payments/` | Later reuse of business services needs a proper web visitor/cart contract. Existing shopping cart schema is device/session bound; a public browser must not impersonate a kiosk. |
| `backend/api/src/rbac/store-permissions.ts` | Add explicit storefront view/edit/publish permissions through the shared registry/default role process; no frontend role-name authorization. |

Imported Shopify/WooCommerce references remain excluded from native storefront selling. The first catalog should use native SelfX products only. Public DTOs must not disclose credentials, integration metadata, private customer images, internal storage keys or staff fields.

## Proposed first milestone

Deliver a single theme with homepage, product list/search, category-backed collections, product detail, responsive navigation/side drawer, basic merchant configuration and draft/preview/publish. Catalog content follows existing native product edits; storefront configuration is separately drafted and published.

Use existing product categories as the initial collections, avoiding a second collection-management system in this first step. Hero/banner text, logo, approved colors, navigation links and featured native product IDs form the initial bounded configuration. Reordering arbitrary page sections, custom content-page builders, custom domains, checkout, accounts, wishlists, shipping, reviews, discounts and live Try-On follow separately. The theme can display legitimate product options and prices without exposing nonfunctional purchase actions.

## Proposed files and contracts

New storefront application: `frontend/storefront/`, with its own app layout, CSS, image configuration and `themes/frontkit/` components. Register it only during the approved implementation, after dependency compatibility and advisories are addressed. One app serves multiple Stores; do not deploy a separate source copy per merchant.

New backend module area: `backend/api/src/storefront/` with `storefront.controller.ts` for public reads, `storefront-admin.controller.ts` for staff edits, `storefront.service.ts`, validated DTOs and focused tests. Register these using the existing application module convention. Shared public contracts may live in `packages/shared/src/storefront.ts` with a public export.

New dashboard entry points: `frontend/web/app/app/online-store/page.tsx`, `frontend/web/components/storefront-settings.tsx`, and `frontend/web/lib/storefront.ts`. Keep existing products/stock/payments screens authoritative. The first sidebar needs Overview, Customize and Navigation only; add other destinations when implemented.

Public route proposal for the first development slice: `/s/:storeSlug`, `/s/:storeSlug/products`, `/s/:storeSlug/products/:productSlug`, `/s/:storeSlug/collections/:categorySlug`, `/s/:storeSlug/search`. Prefix all links through one Store-aware URL helper. Future verified custom-domain routing can use these same renderers with root-relative URLs.

```ts
// Proposed shared boundary: prices are integer minor units, not floating totals.
type StorefrontSummary = {
  slug: string;
  name: string;
  themeId: 'frontkit';
  currency: string;
  publishedVersion: number;
};
type StorefrontProductCard = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
};
```

Only deliberate public catalog image URLs are exposed. Reuse existing authorized media resolution internally and design public cache lifetimes around URL expiry; do not expose storage keys or relax sensitive-image access.

## Task 1 — Storefront state and authorization

Files: Prisma schema and a new additive migration; storefront backend DTO/service/admin controller; central permission registry/default role setup; relevant six project documents.

- [ ] Define a Storefront row tied one-to-one to `organizations.id`, with globally unique normalized Store slug, fixed theme ID, schema-versioned draft/published configuration, optimistic edit version, publication status and timestamps.
- [ ] Define StorefrontProduct publication rows with compound Store/product foreign keys and unique public product slug within the Store. Visibility is separate from product active/VTO flags. Native-source eligibility is always rechecked.
- [ ] Keep draft edits private; publication atomically copies validated configuration/publication selection to the published representation. Product descriptive/price updates remain live; hiding/deactivation/suspension must take effect immediately.
- [ ] Add staff endpoints under `/api/v1/admin/stores/:storeId/storefront` for read/update, plus explicit publish/unpublish actions. Use existing session, impersonation and Store permission checks; audit actual actor and Store.
- [ ] Test: Store A cannot read/edit/publish B; inactive Store cannot publish; missing publish permission is denied; concurrent edits return 409; duplicate Store/product slugs are rejected; cross-Store featured IDs and external mappings are rejected; unpublish hides public data.

## Task 2 — Narrow public catalog API

Files: storefront public controller/service and tests; shared contracts; media/catalog query helpers only where actual reuse is needed.

- [ ] Add `/api/v1/storefronts/:storeSlug`, `/products`, `/products/:productSlug` and `/collections` public GET endpoints. Resolve slug to an active published Store first.
- [ ] Filter by native source, Store ownership, product active state and published visibility on every read. Do not filter ordinary catalog availability by VTO eligibility or positive stock.
- [ ] Bound search length, page size and filter values. Return selected public fields, integer prices, Store currency and permitted product imagery. Missing price shows a clear unavailable-price state.
- [ ] Use Store and publication revision in cache keys. Initially prefer uncached reads over a cache that can show hidden or another Store's data. Add rate limits under existing API conventions.
- [ ] Test: anonymous catalog reads succeed only for published Store/products; search/category/direct links cannot reveal drafts or other Stores; deactivation/unpublish takes effect; sold-out products remain browsable; inactive/missing Store returns a generic unavailable response.

## Task 3 — Preserve the theme and connect public pages

Files: `frontend/storefront/` routes, `themes/frontkit/`, API adapter, own package/config files; upstream LICENSE and provenance notice.

- [ ] Adopt only the needed theme components, with matching styles/fonts. Replace seed imports with the public contract adapter and shared Store-aware link builder.
- [ ] Keep native theme buttons and design. Do not import the theme's global stylesheet into `frontend/web` or replace dashboard primitives.
- [ ] Remove demo prefilled cart, vendor promotions, unsupported currency switcher, fake ratings/UGC/deals and inert forms from the public-catalog milestone. Keep the layouts/components available for later implemented features where appropriate.
- [ ] Fix keyboard/touch submenu access and color selection semantics while retaining visual appearance. Ensure menus and dialogs restore focus and close with Escape.
- [ ] Add Store metadata, product canonical URLs, valid unavailable/empty/error states, and image fallbacks. Preview pages use noindex/no-store and require an authenticated preview exchange or short-lived scoped token.
- [ ] Test links under two Store prefixes, isolation of CSS/theme settings, category/search results, direct product links, loading/error states and invalid preview access. Validate responsive layouts at 375, 768 and 1440 CSS pixels with keyboard and reduced motion.

## Task 4 — Merchant configuration and publication

Files: proposed dashboard pages/component/API wrapper; existing authenticated shell, navigation-access module and their tests.

- [ ] Resolve the existing selected Store context and expose Online Store only to authorized users; retain loading/denial states.
- [ ] Provide bounded inputs for name/logo/banner, approved color fields, navigation and featured native products; validate again on the server. Use existing catalog/media pickers where compatible.
- [ ] Save drafts with expected version; open a protected preview; explicitly publish/unpublish. Show live status separately from unsaved/draft status.
- [ ] Test read-only/edit/publish capabilities independently, impersonation scope, Store switching while editing, stale draft rejection, publication visibility and an empty catalog.

## Task 5 — Acceptance and next stage

- [ ] Run API tests, migration checks, affected dashboard tests/typecheck, storefront lint/typecheck/build and visual checks. Review current dependency advisories before choosing production versions; do not copy the reviewed lockfile blindly.
- [ ] Demonstrate: merchant edits banner -> saves draft -> public view stays unchanged -> private preview shows draft -> publishes -> public view changes; editing an already published native product updates its public details.
- [ ] Demonstrate: Store A cannot see B's drafts/products and suspended/unpublished Stores have no public catalog exposure.
- [ ] Only after this milestone is accepted, plan the browser cart/session model and real online checkout against central commerce/payment services. No demo purchase/payment or fake kiosk identity is an acceptable bridge.

## Verification record

Runtime checks and browser limitations are recorded in `2026-12-06-frontkit-review-results.md`. This plan is a scoped proposal, not a claim that the above tasks are implemented.
