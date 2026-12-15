# Frontkit first-theme review results

Review date: 2026-12-06. Source: https://github.com/thefrontkit/nextjs-ecommerce-starter at commit `4184f429a88d77691963c20822a4c244d1a1aa3d`.

The source archive is in the ignored `tmp/frontkit-review-4184f429/` folder. Its ZIP SHA-256 is `956A056517EBF7C798D2C9544A35045C1612A0EE0AB6ADD802EF54D322D39CEA`. All 96 extracted files matched their archive contents. The source was not added to the SelfX application or npm workspaces. The upstream MIT LICENSE is present.

## Checks performed

| Check | Result |
| --- | --- |
| Source scripts/configuration | Inspected `package.json`, Next/PostCSS configuration and source patterns. No obfuscated remote-code loader found in this limited static review. |
| Dependencies | `npm ci --ignore-scripts --no-audit --no-fund` installed 598 packages in the ignored review folder. No package lifecycle scripts ran. |
| Production build | `next build` exited 0. Next 16.1.6 compiled and TypeScript, page-data collection and seven static pages completed. The build warned that the parent SelfX lockfile was inferred as workspace root because the review copy sits beneath the repo. |
| Lint | ESLint exited 0 with **28 warnings, 0 errors**, mostly unused imports and plain `<img>` usage. Warnings remain in the untouched upstream copy. |
| Local HTTP routes | Production server returned 200 for `/`, `/products`, `/categories/women`, `/products/relaxed-linen-shirt`, `/search?q=linen` and `/cart`. This verifies server rendering/route availability, not client interactions. |
| Missing routes | `/products/not-a-real-product` and `/categories/not-a-real-category` returned HTTP **200** while their response included the Next 404 fallback marker and `noindex`. True 404 status needs attention during integration. |
| npm audit | 16 dependency findings: 2 critical, 2 high and 12 moderate. Affected packages include direct `next` and `shadcn` and transitive `cross-spawn`, `postcss` and `sharp`. See `2026-12-06-frontkit-dependency-audit.json`. Severity is an advisory report, not proof that each path is exploitable here. Update and reassess before shipping. |
| Browser visual review | **Unavailable.** The browser access host reported unavailable, and Chrome accessibility capture failed twice. Desktop/mobile appearance, layout, interactions and accessibility were not visually verified. |
| Repo impact | Only this review report, the scoped plan and the audit summary were added. The pre-existing `mobile/pubspec.yaml` modification was not touched. |

## Adoption judgment

Frontkit remains a useful first-theme candidate because its home, product list, category, product, search and cart routes render and its visual components are separable from SelfX dashboard UI. It cannot be published as a working SelfX shop unchanged: content is seeded, shopping calculations and stock are demo values, variant choices are not preserved by cart logic, currency selection changes only a label, and checkout/other controls link to the author’s paid kit. Some customer-facing claims and success messages are placeholders. Its pinned dependencies also need remediation.

Implement the first milestone as an active Store’s publishable catalog with basic theme customization, then visually verify it in a working browser at phone and desktop widths before approval. The task sequence and SelfX file map are in `2026-12-06-storefront-foundation-review.md`.
