# Customer discovery stage three

Use the approved stage-one rules and stage-two handoff. Preserve unrelated work.
No commits, push, deployment or notifications in this stage.

1. Add a unique customer/Store follow relation and migration. Add customer-owned,
   idempotent follow/unfollow/read APIs; active-Store validation and account
   deletion cleanup. Verify authorization, isolation, concurrent repeats and
   inactive Store handling against PostgreSQL.
2. Reuse discovery visibility/media projections for favourites, keeping existing
   DEMO/STORE identifiers. Return complete saved products immediately, retain
   unavailable saves for removal, and keep Try-On eligibility separate. Test
   active non-VTO products, category ownership and customer boundaries.
3. Share follow/favourite state through CustomerExperience. Prevent duplicate
   in-flight mutations and stale refreshes; clear state on account change. Add
   Follow/Following beside Store identity in details and Store pages. Keep saved
   product Try-On personal; revalidate at action time and retain explicit QR mode.
4. Verify shared personal/Store credit reservation, concurrency and refunds using
   existing integration fixtures, plus focused mobile tests and rendered layouts.
   Run schema validation, typechecking and changed-file Flutter analysis. Record
   migration/deployment needs and any remaining pre-existing test failures.

Completed locally. Evidence: `docs/CUSTOMER-MOBILE-DISCOVERY-3.md`.
63 unique backend checks and 21 mobile tests passed; local Follow/Following
renders reviewed. Schema validation and API typecheck passed. One unrelated
existing Flutter lint is recorded. No commit, push, production migration,
deployment or notification work was performed.
