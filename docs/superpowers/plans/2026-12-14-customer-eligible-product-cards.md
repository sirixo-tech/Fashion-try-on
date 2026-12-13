# Customer eligible product cards implementation plan

Goal: Match the approved first reference card and hide products that cannot be
tried on throughout mobile discovery, Store browsing, details and favourites.
The approved change supersedes the earlier all-active-products display rule.

1. Add regression cases for disabled/non-garment/inactive-category/unsafe-image
   and imported non-clothing products, filtered paging and sample fallback.
   Verify failing tests before changing implementation.
2. Reuse existing category/media eligibility in the customer discovery service.
   Apply coarse database filters and bounded keyset scanning before assembling
   an eligible page. Detail, saved-product and launch source reads use the same
   eligibility. Keep saved identities in storage without showing hidden rows.
3. Match existing sample cards: .75 image aspect, rounded white card, peach heart,
   compact Store identity and orange outlined hanger Try it on control. Retain
   independent detail/favourite/Try-On actions and accessible text scaling.
   Hide stale unavailable data defensively in the mobile read state.
4. Run focused PostgreSQL/API and Flutter tests and type/analysis checks. Review
   normal, narrow RTL and large-text renders against the reference. Update the
   six project evolution notes without disturbing pending theme work.

No migration, dependency, merchant inventory mutation, commit, push or deployment
is part of this change. Existing sample people and credit/QR rules remain intact.

Completed locally. Verification and rollout limits are recorded in
`docs/CUSTOMER-MOBILE-ELIGIBLE-CARDS.md`.
