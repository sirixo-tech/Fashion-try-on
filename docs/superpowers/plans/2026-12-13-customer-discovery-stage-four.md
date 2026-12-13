# Customer discovery stage four

Reuse the approved discovery rules and stage-three handoff. Do not push, deploy
or send real notifications during implementation. Preserve unrelated changes.

1. Add explicit, permission-guarded Store product/collection launch events with
   a unique Store/kind/resource key. Collection launches expose only the chosen
   saved visible collection's name and link to its Store; other draft content
   stays private. Add merchant confirmation controls on saved resources.
2. Fan out durable events in bounded, restart-safe batches to current followers
   with notifications enabled. Reuse the inbox/device-delivery queue. Recheck
   account, preference, follow, Store and resource eligibility before push.
   Ordinary saves and commerce sync never invoke announcement logic.
3. Extend inbox/push copy and authenticated notification lookup. Route taps using
   the session-owned notification ID, then open product/Store or the existing
   saved look. Preserve generation, payer and QR state. Localize new copy.
4. Test idempotency, batches, opt-outs, tenant permissions, inactive/deleted
   resources, retry behavior, mobile routing and existing look notifications.
   Run schema/type/analysis checks and focused web/mobile visual reviews.

Completed in source. Verification and release limits are recorded in
`docs/CUSTOMER-MOBILE-DISCOVERY-4.md`. The migration is applied to the previously
authorized local database and disposable test databases. Production migration,
normal generated-client build, API/web deployment and mobile distribution remain
separate release actions. All notification verification uses simulated delivery.
