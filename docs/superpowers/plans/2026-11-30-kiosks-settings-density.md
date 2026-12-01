# Settings density and web-admin kiosk refinement

Continue inline within the approved admin migration using Superpowers verification, UI/UX Pro Max and the existing scoped coss adaptations. No agents, branches, commits, dependencies or deployment.

1. Establish baseline Settings, kiosk lifecycle/configuration and navigation tests. Add regressions for pending pairing dismissal, recoverable compact unpair/remove confirmation, failed-load feedback and pending editor fields. Preserve exact Store-scoped payloads and permission checks.
2. Tighten only Settings presentation: page-local CSS for compact label/control rows, bounded dropdowns, closer upload limits and a constrained login form. Extend browser checks to assert actual desktop control widths and alignment, not just overflow.
3. Refine `/app/kiosks`: scoped flat table, wrapping actions, honest loading/empty/error states, compact pairing and destructive dialogs with pending locks and retry. No speculative filters, new operations or tenant selector.
4. Refine `/app/kiosks/[deviceId]/edit`: scoped responsive flat sections, clear labels, pending/error/success feedback, locked draft/upload controls and visible actions. Preserve configuration validation, allowed values, media upload limits, fallback/serialization and all API contracts.
5. Verify focused tests, frontend types/lint, isolated build, seven viewport/theme profiles and synthetic pairing/state/configuration/upload/access interactions. No screenshots or live device/settings writes. Review the diff, document edited/new files and stop the isolated preview only.

Runtime scope: Settings page + new local CSS module; kiosk list + configuration page + local editor CSS module. Exclude Flutter kiosk, backend/database/env, integration implementations, public UI, downloads/release-management workflow and new device functionality. Preserve earlier pending work.

## Completed

All five steps completed. Baseline: 42 passing tests. Four new regressions failed for the expected missing UI behaviors; final: 46 tests passed across four suites. Frontend TypeScript, focused ESLint/format checks and isolated production build passed (67 pages).

Both browser scripts passed the seven established viewport/theme profiles. Settings controls measured 192px; login fields stayed within the bounded form. Kiosk checks covered compact dialogs, pending protection, pairing/action failures and retries, exact Store-scoped payloads, configuration/media upload, access restrictions and failed-load recovery. Eight scoped axe scans retained only the existing orange/white primary-action contrast exception. No screenshots or live resource writes were created.

Final runtime diff review confirms three edited pages and two local CSS modules. The isolated preview was stopped and the user's local servers were left untouched. Full file mapping, evidence and limits: `docs/admin-ui-poc/kiosks-settings-density.md`.
