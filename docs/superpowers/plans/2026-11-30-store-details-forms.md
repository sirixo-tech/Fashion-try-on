# Store details and forms refinement

Continue the approved admin migration using the existing design system and coss references. Work inline without agents, branches, commits or deployment.

1. Verify existing Store detail, creation, Store Admin account and kiosk-edit tests. Preserve current routes, permissions, exact API payloads, plan prices, credential handling and all operational actions.
2. Opt in only Store detail and creation to the admin appearance. Simplify redundant framing in the details metrics/plan/profile layout and form sections. Retain the useful onboarding summary. Give initial loading, unavailable and failed-refresh states explicit accessible feedback.
3. Apply shared compact/standard/wide dialog sizes with scrolling bodies and visible actions. Preserve existing account controls inside Edit Store and kiosk configuration validation/upload logic. Disable dismissal during related pending work and show pending action feedback.
4. Verify focused tests, types, lint, isolated production build, light/dark and responsive browser interactions, accessible labels, and unchanged mutation payloads using synthetic intercepted APIs. No screenshots or live account mutations. Report every modified/new file and material limitations.

Boundaries: no backend/database/environment changes, no Flutter mobile/kiosk changes, no integration implementation changes, and no redesign of Store product/shopping/payment pages in this task.

Completed 2026-11-30: all four steps verified. Baseline 35 tests; final 39 tests passed. Frontend types, focused lint, isolated production build and seven responsive/theme browser profiles passed. Ten scoped axe scans retain only the approved orange/white button contrast exception. Loading/retry, empty kiosks, exact Create/Edit payloads, draft recovery and read-only controls checked. See `docs/admin-ui-poc/store-details-forms.md` and `store-details-results.json` for evidence and limitations. No screenshots, live mutations or deployment.
