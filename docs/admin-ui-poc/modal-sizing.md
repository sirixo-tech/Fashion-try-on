# Admin dialog sizing refinement

Approved on 2026-11-29 after the comparison of SelfX and DigitalTag Edit user dialogs. This is limited to the approved Users and Activity admin surfaces.

## Implementation

- Add optional `DialogContent` sizes through public `@selfx/ui`: compact (24rem), standard (32rem), and wide (48rem) on desktop. Smaller viewports retain 1rem side margins. Consumers that omit the option keep their existing layout.
- Use standard width for Edit user with stacked identity fields. Preserve password/status, Platform access, all Store memberships, first-Admin assignment, validation, versioned save payloads and protected links.
- Use compact width for user deletion and wide width for deletion history and Activity details.
- Adopt the pinned coss header/panel/footer composition with a scrollable body and visible header/actions. Read-only bodies support keyboard scrolling. History keeps its existing pagination and gains an explicit footer Close action.
- Preserve orange primary/secondary-button colors, green dropdown states, current backdrop, and existing Base UI focus/close behavior. No new dependencies, environment variables, backend or database changes.

Edited runtime files: `packages/ui/src/components/dialog.tsx`, `packages/ui/src/index.ts`, `packages/ui/src/styles/admin-ui.css`, `frontend/web/components/user-editor.tsx`, `user-delete-dialog.tsx`, `user-deletion-history.tsx` and `activity-details.tsx`. No new runtime files. This report is new; the existing notice, tests and browser scripts are updated.

## Verification

The Users regression assertion failed against the original wide dialog before implementation. The first browser run found an ambiguous Close selector, corrected to select the footer. Activity's mobile accessibility scan identified the newly scrollable read-only body as needing keyboard focus; explicit focus support was added to details/history.

Final verification:

- 34 focused tests passed across Users, admin scope, Activity and date range. One intermediate calendar test timed out while the production build ran concurrently; the final serial run passed without changing test timeouts.
- UI/web TypeScript checks, targeted ESLint, `git diff --check` and the isolated production build passed (67 pages; existing unrelated image-element warnings remain).
- Users browser checks passed in light/dark themes across 375, 390, 768, 1024, 1440 and 1920px. Verified 384/512/768px desktop dialog widths, stacked equal-width identity inputs, body scrolling with stationary header/footer, phone containment at 700px height, keyboard history scrolling, paginated history, existing save/password/delete behavior, Escape/focus restoration and read-only protections.
- Activity browser checks passed, including details and calendar interactions; all 11 scoped axe scans reported no violations. Users scans retain only the known primary-button contrast finding below.
- Browser requests used synthetic intercepted APIs; no real account mutations or screenshots were captured. The temporary preview was stopped after verification. The user's local development servers and production were not restarted or deployed.

Machine-readable results remain in `after/results.json` and `../activity-logs/screenshots/results.json`. Reproduce with the existing external Playwright/axe tools and `verify-users-ui.mjs after --no-screenshots` / `verify-activity-ui.mjs --no-screenshots` against a local build.

The previously requested orange/white primary-button palette retains its existing 2.75:1 contrast finding. It is not changed by this sizing refinement. Formal application-wide accessibility certification and live backend mutation testing remain outside this UI check.

## Subsequent modal interaction refinement

The user subsequently approved the proposed interaction polish. Existing files are edited; no runtime file or dependency is added.

- Scoped popups fade and move upward by 6px from 98% scale over 200ms, and close over 140ms. A soft shadow and 3px backdrop blur separate the popup from the page. The existing popup size rules and colors are retained.
- Users Edit, deletion, history and Activity details wait for Base UI's close-complete event before parent removal. Reduced-motion preferences remove movement and spinner rotation; the existing global accessibility rule caps transitions at 0.01ms.
- Edit user uses a concise header. Platform access, Store memberships and first-Admin assignment use keyboard-accessible collapsibles, initially closed. Mounted content and parent-owned changes preserve selections when toggled.
- Dirty edits and staged Store selections prompt a compact AlertDialog for Cancel, close icon, Escape or outside dismissal. Keep editing receives initial focus; Escape keeps the form. Discard closes without submitting.
- Pending saves/assignments/deletions show busy text and a spinner. Edit/deletion dismissal is blocked while pending. Existing validation, password clearing, request payloads, membership protections and API scope remain unchanged.
- Successful save/assignment uses the existing five-second SelfX notification provider. After save and list refresh, focus returns to the matching Edit button or Search when that row is absent. This fixes a browser-observed focus loss when refreshing replaced the original trigger.
- Scrollable panels use thin native scrollbars, local scroll shadows and visible keyboard focus. Footer actions retain the existing palette and press feedback.

The new unit checks reproduced the missing discard confirmation, close-button busy protection and collapsed-section behavior before implementation. Browser coverage now checks both normal and reduced motion, nested confirmation accessibility, pending request dismissal, successful save notification and close lifecycle.

Final follow-up validation passed: 37 focused tests across four files, UI/web type checks, targeted ESLint, diff checks and the isolated 67-page production build. Users browser checks passed in both themes and all six widths, including normal/reduced-motion profiles, all dismissal paths, pending-save protection, retained edits, focus after refresh, notification and measured exit lifecycle. Activity browser checks and all 11 scoped axe scans passed. The nested discard confirmation also passed axe; Users retains only the existing orange/white button contrast finding. No screenshots, live account mutations, environment changes or deployment were performed. Only the temporary preview was stopped after checking; the user's development servers remain running.
