# Customer product model browsing

Reuse the approved reference and existing sample-product screen. No new approval,
backend behavior, migration, push or deployment is part of this UI change.

1. Add a failing Store-details model/upload regression and update feed expectations.
2. Put the feed favourite beside the title and omit card Store labels. Keep orange
   card actions and safe eligibility rules.
3. Reuse the existing product pager/model/upload/primary-action layout for Store
   details, inserting fresh name/price/description and Store/Follow information.
   Keep existing constructors compatible. Resolve each Store product before use,
   retain compatible model selection and browse the current filtered list, loading
   the next feed page when available. Preserve samples without Store controls.
4. Wire selected models and explicit upload to the existing personal-credit Studio.
   Verify stale responses, unavailable products, paging, RTL/large text, navigation,
   Store following, double actions and old sample-product behavior.
5. Run focused Flutter tests/analysis and inspect normal/narrow local renders.
   Record results and changed/new files without touching pending theme work.

Completed locally. Verification and release limits are recorded in
`docs/CUSTOMER-MOBILE-PRODUCT-DETAILS.md`.
