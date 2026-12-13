# Customer discovery stage two

Approved design: `docs/CUSTOMER-MOBILE-DISCOVERY-1-CATALOG-RULES.md`.
Implement within the existing customer API and Flutter app. No schema migration,
publishing switch, following, notifications, checkout or kiosk changes.

1. Add authenticated discovery reads and PostgreSQL tests. Verify automatic
   active Store visibility, audience normalization, global sample fallback,
   bounded stable cursor pages, safe product/branding projections and prices.
2. Add a customer-owned mobile discovery controller and feed/detail/Store views.
   Reuse current styling, sample assets, saved garments and studio callbacks.
   Verify search/filter/reset/paging, navigation, errors and empty states.
3. Connect normal Home to discovery; retain explicit QR Store mode. Discovery
   Try-On uses the existing personal-credit path, never automatic sponsorship.
4. Run API tests/typecheck, Flutter analysis/widget tests and visual captures.
   Review changed files for private-data leaks, stale requests and regressions.
   Record limitations and update the six project document summaries.

Preserve unrelated working changes. Do not stage, commit, push or deploy.

Completed locally: all four steps. Evidence and known older test failures are
recorded in `docs/CUSTOMER-MOBILE-DISCOVERY-2.md`. API checks: 35 passed and
typecheck clean; focused mobile: 13 passed and changed-file analysis clean.
No new migration, commit, push, release build or deployment.
