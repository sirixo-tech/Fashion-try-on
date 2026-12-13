# Customer mobile — Email-first authentication

Approved in the current chat on 2026-12-13. Supersedes phone entry/login and SMS
consent presentation in CUSTOMER-MOBILE-5 and CUSTOMER-MOBILE-11. Reuses the
existing email verification, password recovery and CUSTOMER-MOBILE-12 Google
linking rules. Merchant/staff authentication and authorization are unchanged.

## Active experience

- Signup: name, email, password (8–128 characters), then the bound six-digit
  email verification code. Create account and Continue with Google submit the
  existing acceptance flag and current terms version; there is no checkbox.
- Login: email and password, or Continue with Google. Email codes are used for
  signup verification and password recovery, not an extra code on every login.
- The approved reference layout uses SelfX assets, cream/orange branding,
  accessible labelled fields, password visibility, Forgot password, linked
  policies and a language action. Login and signup use one localized inline
  notice with tappable Terms & Conditions and Privacy Policy links. Signup has
  no decorative shopping-bag icon and fits normal phone viewports without
  scrolling. Overflow remains scrollable for keyboards, errors and large text.
- No signup/login/profile phone fields, Mobile tab, SMS consent or phone linking.
  Google is the only social button in the updated customer entry UI. Existing
  Apple backend identities/reauthentication remain for compatibility.
- There is no Superadmin toggle or Mail Settings change.

## Dormant phone implementation

`customer.config.ts` returns `phoneAuthEnabled: false`. This is a source policy,
not an environment switch, and Firebase credentials cannot turn it on.
Capabilities report phone=false. The auth service rejects phone request, phone
login and linking before provider/database work. `/auth/login` accepts email
only; direct calls with phone aliases also fail closed. Old clients receive a
failure rather than a session. Existing sessions are not revoked by this policy.

The Flutter `customerPhoneAuthEnabled` policy stays false even against an older
API. Profile entry points, stale code screens and phone token exchange are
blocked. `CustomerCodeScreen`, `CustomerPhone`, Firebase setup, controller
exchange logic, server phone methods/limits, database identities and consent
fields remain for future approved work. Disposable integration tests explicitly
enable the service's in-memory policy only to exercise preserved phone code.

A future restoration must review both policies, API validation, mobile entry
presentation, consent, secure ownership linking, rate limits and real-device SMS
acceptance. Reversing a single flag is not a complete rollout. Firebase messaging
and push setup are retained. No Firebase Console changes or identity deletion.

Signup already accepts email without a phone. Its optional legacy phone payload
remains compatible with older signup clients and is stored only as pending,
unverified contact; it never enables phone authentication.

## Accounts and rollout

A SELECT-only production audit on 2026-12-13 found 17 ACTIVE customers, zero
without email, and zero Firebase-phone accounts lacking a verified Email/Google
alternative. It printed aggregate counts only and changed no records. Repeat
this readiness audit immediately before a later deployment. Resolve any new
phone-only account through verified existing-session/support identity proof;
never attach an email or claim an account merely from an unverified contact.

No schema migration, account merge, password replacement, credit allocation or
history rewrite is required. Existing Google linking authority, suspension,
session rotation, account deletion and tenant boundaries remain unchanged.

Deploy the API to enforce the server policy, then build/distribute the mobile
app for the new UI. This task performs neither deployment nor distribution.
Tests use simulated mail/Google/Firebase; real mail delivery and Google device
sign-in still require deployment/device acceptance.

## Verification

The focused regression tests are `customer-phone-auth-policy.spec.ts` and
`customer_email_auth_test.dart`; existing auth HTTP/integration, identity,
password, entry, code, controller and language suites cover remaining flows.
The dedicated localhost `customer_auth_test` database is disposable and uses
simulated providers. Rendered reviews are under ignored
`tmp/customer-email-auth/`. Final verification on 2026-12-13:

- 89 backend tests passed, including real disposable-PostgreSQL auth integration,
  secure Google linking, HTTP validation, disabled-phone enforcement and dormant
  phone behavior. API TypeScript and affected-file ESLint passed.
- 95 mobile tests passed across the affected authentication, entry, controller,
  account, profile and 20-language suites. The broader selection also has six
  existing failures: Home skeleton copy, header balance semantics, Back routing,
  Home/Saved navigation in the large-text test, About version formatting and the
  profile photo flow. The first five reproduce with the original committed auth,
  controller/profile screens and tests; the photo failure reproduces with the
  original Profile screen. They remain outside this authentication change.
- Flutter analysis passed with informational lints non-fatal. Its only report is
  the existing missing-braces info at `customer_experience_screens.dart:3261`.
  No authentication-file errors/warnings were reported. Whitespace checks passed.
- Actual Flutter login/signup screenshots were rendered with packaged logo and
  real fonts, then visually inspected. Authentication actions fit narrow screens,
  landscape, keyboard insets and 1.8x text; forms scroll when needed.
- Production account audit: 17 active customers; no phone-only dependency found.
  No production data changes, deployment, APK build or live provider requests.

## Inline policy and compact signup follow-up (2026-12-13)

Login and signup share one localized inline sentence, with tappable Terms &
Conditions and Privacy Policy links. There is no signup checkbox or checkbox
validation gate. Continuing with email signup or Google still sends
`acceptTerms: true` and the current `termsVersion` through the unchanged backend
contract. The shopping-bag icon is removed and signup spacing is compact.

Verification: 66 focused mobile tests passed, including the updated signup
regressions, all 20 language catalogs/layouts, both policy URL targets, email and
Google acceptance requests, email verification, and keyboard/large-text fallback.
Real-font viewport tests confirm zero signup scroll extent at 390x844 and
360x800 with system-safe insets; smaller/keyboard/large-text layouts retain
scrolling. Login/signup screenshots were rendered and visually inspected.
Changed UI/test files pass Flutter analysis with no issues. No backend changes,
commit, push, APK build or deployment were performed for this follow-up.
