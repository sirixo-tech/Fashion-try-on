# Pinned design references

Source revision: `106c20b698cad8f7a3f549fd55747a641c8cfd40`.

- [coss table](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/ui/table.tsx): relative scroll-container positioning, semantic table parts, sentence-case headers and restrained row separation.
- [coss button](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/ui/button.tsx): coherent outlined controls, subtle elevation, visible focus and stable press styling. SelfX sizes, Base UI Button and disabled tooltip behavior remain intact.
- [coss table particle](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/particles/p-table-7.tsx): table composition and text-based statuses. The surrounding card frame is deliberately omitted per user feedback. Existing server pagination/filter ownership remains intact; no TanStack dependency added.
- Installed coss skill: styling, table and portal references. Existing Dialog/Select composition is retained; React context forwards opt-in theme attributes to their popups/backdrop.
- Installed coss `references/primitives/collapsible.md`: controlled Root/Trigger/Panel composition for the existing public `@selfx/ui` Collapsible. No new primitive or dependency was added for the compact Filters disclosure.
- [coss Combobox](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/ui/combobox.tsx) and [searchable trigger particle](https://github.com/cosscom/ui/blob/106c20b698cad8f7a3f549fd55747a641c8cfd40/apps/ui/registry/default/particles/p-combobox-10.tsx): Trigger/Value plus popup Input/List/Item composition. Selectively adapted in public `SearchSelect` using the already installed Base UI and SelfX Button/Input. Remote query and incremental-loading ownership stay in the Users component; unrelated multi-select and chips are omitted.
- UI/UX Pro Max: Python searches for `enterprise dashboard minimal` and `keyboard focus modal`. Use the relevant minimal enterprise layout/focus guidance. Reject unrelated marketing structure, colors/fonts and framework-upgrade advice.

No complete coss component package or global style preset was installed. This is the foundation/visual-pattern stage of Option B, not wholesale component replacement. Licensing is retained in [the UI package notice](../../packages/ui/THIRD_PARTY_NOTICES.md).
