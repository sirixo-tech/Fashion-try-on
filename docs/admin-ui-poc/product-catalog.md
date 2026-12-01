# Products and catalog refinement

Implemented 2026-11-30 as the next approved admin modernization group. Reuses public `@selfx/ui` components and the existing scoped admin appearance. No application dependencies or shared product-control implementation changes were introduced.

## Catalog lists

- Garments and Jewellery have a clear single page heading, labelled full-width search and one relevant status filter. The existing product-category switch and server-side search, status, vertical and pagination contracts remain.
- On the merchant Garments page, authorized managers see Enable Imported and Disable Imported directly in the toolbar alongside Sync to Kiosks and Add. Other catalog views group the two bulk actions in the Imported products menu.
- Garment names, descriptions and fallback slugs wrap within the Product column. A long imported description can span multiple lines while type, price, status, Try-On and row actions stay aligned at the top of that row.
- Active counts explicitly refer to the current page and are hidden during loading. Duplicate table headings/card framing are removed; pagination wraps on narrow screens.
- Image thumbnails open a wide contained preview, with keyboard-accessible controls and an unavailable-image fallback.
- Bulk and deletion confirmations use compact widths, pending action feedback and disabled dismissal during requests. Recoverable failures are readable inside the confirmation.

## Add/Edit and stock

- The editor uses scoped controls, consistent field spacing and responsive information/image sections. Variant rows and optional colour images use simpler section separators. The sticky Save/Cancel actions remain.
- Main product images can be enlarged without changing the draft. Empty and unavailable previews are explicit. Object URL ownership/cleanup remains with the existing upload workflow.
- Save feedback exposes a pending state. Existing drafts, unsaved-navigation confirmation, upload/dimension validation, currency handling, stock version checks, duplicate option validation and partial-save recovery remain intact.
- Stock & Pricing uses a wide dialog with one scrolling body and a visible action footer. View-only users retain text/table values and no mutation controls.
- Imported commerce products remain website-managed: no native stock/edit/delete actions are added and the informational editor remains read-only.

## Existing routing bug fixed

Browser verification found that `normalizeAccessRoute` recognized only the two list paths. The application shell therefore blocked an authorized Store user from their nested Garments/Jewellery Add/Edit routes before the editor mounted.

Those two route families now inherit the same `/app/products` navigation rule. Active Store and explicit `stores.view` resource permission are still required, Platform accounts remain blocked, and editing continues to require `products.manage` in the page/API. Four parameterized tests reproduced the failure before the fix and verify allowed/denied cases. No backend authorization was changed.

## Changed/new files

| Status | File | Purpose |
| --- | --- | --- |
| Edited | `frontend/web/components/store-products-catalog.tsx` | Scoped list appearance, toolbar/menu, image preview, compact pending confirmations and readable failures. |
| Edited | `frontend/web/components/store-product-editor.tsx` | Scoped responsive editor, main preview, simpler variant framing, retry and pending save feedback. |
| Edited | `frontend/web/components/product-stock-dialog.tsx` | Wide dialog, scrolling body, fixed action section and pending feedback. |
| Edited | `frontend/web/app/app/products/page.tsx` | Scoped access/loading/error states and access-load Retry. |
| Edited | `frontend/web/lib/navigation-access.ts` | Product Add/Edit paths inherit the existing product-view rule. |
| New | `frontend/web/components/product-image-preview.tsx` | Shared product-specific thumbnail/main-image viewer with a wide dialog and unavailable state. |
| New | `frontend/web/components/product-editor.module.css` | Editor-only label spacing; does not affect Settings or public interfaces. |
| Edited | `frontend/web/components/store-products-catalog.test.tsx` | Preview/search/scope and compact pending bulk confirmation checks, retaining prior security tests. |
| Edited | `frontend/web/components/store-product-editor.test.tsx` | Scope and larger main-image regression coverage, retaining prior stock/draft/revocation tests. |
| Edited | `frontend/web/components/product-stock-dialog.test.tsx` | Wide dialog and scrolling body assertions alongside existing stock tests. |
| Edited | `frontend/web/lib/navigation-access.test.ts` | Four product route cases with allowed, missing permission, missing Store and Platform-account checks. |
| Edited | `docs/admin-ui-poc/README.md` | Links this continuation. Earlier stages are retained. |
| New | `frontend/web/scripts/verify-product-catalog.mjs` | Local synthetic Playwright/axe checks including valid in-memory PNG uploads. |
| New | `docs/admin-ui-poc/product-catalog-results.json` | Browser verification output. |
| New | `docs/admin-ui-poc/product-catalog.md` | This report. |
| New | `docs/superpowers/plans/2026-11-30-product-catalog-ui.md` | Plan and routing-fix evidence. |

Runtime changes are limited to five existing files and two new product UI files. Other pending changes in the checkout belong to previous approved stages and remain intact.

## Verification and limits

- Product baseline: 28 tests passed across the catalog/editor/stock suites. UI checks then reproduced five missing behaviors/assertions. Navigation baseline had 21 passing tests plus four failing new product-path cases.
- Final focused regression run: **57 passed, 0 failed**, across five suites, including failed deletion recovery and pending retry protection.
- Frontend TypeScript, focused ESLint and isolated production build passed. The build generated all 67 pages; existing image-optimization warnings remain in unrelated routes/components.
- Vitest also reports Base UI native-button warnings for link-rendered Buttons. Those link compositions were retained from the existing catalog; no shared Button implementation was changed. The product routing regression and browser interactions above are verified separately.
- Browser verification passed at 1440 light/dark, 375 light, 390 dark, 768 light, 1024 light and 1920 light across Garments/Jewellery lists and editor/create views. Larger image previews fit the viewport; pages have no horizontal overflow.
- Browser functional checks passed for server search/status filtering, compact bulk confirmation error recovery/pending dismissal, exact bulk payload, kiosk-sync feedback, valid in-memory 640px PNG uploads and creation for both verticals, versioned stock edits, external-product restrictions and view-only stock values. There were no unconfigured API calls or page errors.
- Seven scoped axe scans passed except for the previously retained orange-primary/white-text button contrast finding. Browser results are recorded in `product-catalog-results.json`; reproduction is below. All API responses and writes are intercepted synthetic fixtures, including temporary image uploads. No screenshots are generated.
- `git diff --check` passed.

The browser script does not prove live media storage, physical kiosk delivery, commerce synchronization, email delivery or database persistence. Existing integrations and backend implementations were not changed. The preserved orange-primary/white-text palette retains its previously documented contrast limitation; no whole-application WCAG certification is claimed.

## Reproduce browser verification

Start an isolated local preview and use the existing external tooling:

```powershell
$env:SELFX_PLAYWRIGHT_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/playwright'
$env:SELFX_AXE_MODULE = Join-Path $env:TEMP 'selfx-admin-poc-browser-tools/node_modules/@axe-core/playwright'
$env:SELFX_VISUAL_BASE_URL = 'http://127.0.0.1:3014'
node frontend/web/scripts/verify-product-catalog.mjs
```

The script accepts localhost targets only. Its generated PNG exists only in memory for browser dimension/upload tests; it is not a product asset or screenshot.

## Delivery

For a future approved deployment, rebuild the five edited runtime files and two new UI files together with the already pending shared admin migration. Tests/scripts/reports are development artifacts. No production environment edit, migration, backend change, dependency install, push or deployment is required/performed for this continuation. Public storefronts, mobile, Flutter kiosk, Settings and integration implementations are excluded.
