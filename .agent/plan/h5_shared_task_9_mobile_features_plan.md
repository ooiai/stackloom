# Task 9 Plan — H5 Mobile Shell, Home, Notifications, and Account

## Confirmed contracts and assumptions

- The protected H5 route group remains the single authentication boundary. It will compose the mobile shell around its `Outlet`; leaf route files stay thin.
- The real notification inbox is `POST /apiv1/shared/notifications/page` with `{ unread_only?: boolean, archived?: boolean, limit?: 1..100, offset?: >=0 }` and `{ items, total }`. Each item contains opaque string IDs at the frontend boundary: `id`, `dispatch_id`, `title`, `body`, `action_url`, `read_at`, `archived_at`, and `created_at`.
- The real read operations are `POST /apiv1/shared/notifications/mark_read` with `{ ids: string[] }` and `POST /apiv1/shared/notifications/mark_all_read` with `{}`. Unread count is `POST /apiv1/shared/notifications/unread_count` returning `{ count }`. Task 9 will not invent unsupported notification fields or operations.
- The real current-account endpoint is `POST /apiv1/shared/profile/get` with `{}`. It returns `id`, `username`, nullable `nickname/email/phone/avatar_url/display_name/employee_no/job_title`, `tenant_id`, and `tenant_name`; all IDs remain strings.
- Logout uses `h5AuthApi.logout()`. Local cleanup runs in `finally`, clears only `h5Session`, and replaces the location with `/signin`, matching the existing Web failure-tolerant logout behavior without touching the Web namespace.
- Locale switching uses the existing shared i18n provider's `setLocale`, `NEXT_LOCALE` cookie policy, and server reload path.
- There is no reusable shared theme provider today: Web owns a private `StartThemeProvider`. To avoid copying a second implementation, extract a small business-neutral `ThemeProvider/useTheme` capability into `@ooiai/stackloom-ui`, adopt it in both Web and H5 providers, and test the real DOM class plus persistence behavior before changing consumers. This is directly required by the H5 account theme interaction and establishes two real consumers.
- H5 has no domain. Browser tests use only the direct H5 port and do not edit OpenResty.
- Home is intentionally small: localized welcome/navigation content only. Notifications and account own their APIs/controllers; the mobile-shell widget owns layout and route navigation only.

## Verifiable execution plan

1. **Freeze routes, DTOs, UI/provider seams, and listeners**
   - Inspect the backend notification/profile handlers and DTOs, H5 auth/session/runtime, i18n provider, Web theme provider, shared UI exports, H5 checks, and exact listeners on 6620/8606/8607.
   - Verify: record exact contract evidence above; do not signal the protected backend/Web processes, and only start/stop an H5 session whose PID belongs to this checkout.

2. **RED — notification mapping, paging/read transition, and logout isolation**
   - Add literal pure tests for backend-shaped notification data mapping, unread derivation from `read_at`, total-page/current-page bounds, and the page transition after marking the last unread item on a later page.
   - Add a logout transition test using real H5/Web token stores and injected remote logout/navigation seams. Cover both successful and rejected remote logout; H5 clears and navigates while the Web namespace remains unchanged.
   - Verify: run the focused Node tests and record failures because Task 9 helpers do not yet exist.

3. **RED — shared theme behavior**
   - Add an executable shared-UI provider test proving the initial stored theme applies the real `<html>` class/color scheme and that `setTheme` updates the DOM plus persistence.
   - Verify: run only the focused UI test and record failure because the provider export is missing.

4. **RED — mobile browser behavior at 390x844**
   - Add `e2e/member-shell.spec.ts` using an H5-only encrypted test session and route-level encrypted API fixtures matching the complete real DTOs.
   - Cover the public sign-in surface; protected home, notifications, and account surfaces; unauthenticated guard regression; bottom-navigation active state; header/nav/content bounding boxes and non-overlap; notification loading, empty, error, and populated states; mark-read/paging behavior; real locale cookie/reload/copy change; real theme DOM/persistence change; and logout/Web-namespace isolation.
   - Verify: run the focused browser suite against the current app and record expected missing-route/surface failures before production changes.

5. **GREEN — shared theme and H5 provider composition**
   - Implement the minimum generic shared UI theme provider/hook. Replace Web's private provider body with the shared provider and compose H5 providers with the same capability.
   - Verify: focused UI provider tests pass; Web provider regression tests/typecheck remain green.

6. **GREEN — app-local feature APIs, controllers, views, and mobile shell**
   - Add H5 notification contracts/API/helper/controller/view using only `h5Http`; support unread count, page, unread filter, refresh, mark-one-read, and mark-all-read with explicit loading/empty/error/populated states.
   - Add H5 account contracts/API/helper/controller/view using only `h5Http`, `h5AuthApi`, `h5Session`, shared i18n, and shared theme. Show the real profile and expose locale/theme/logout controls.
   - Add the localized home view and mobile shell/header/bottom navigation. Use shared UI primitives, `viewport-fit=cover`, top/bottom safe-area padding, and content padding that prevents bottom-nav overlap at 390x844.
   - Replace the Task 8 null seam and add protected `/`, `/notifications`, and `/account` thin routes. Regenerate the real TanStack route tree and update executable route checks.
   - Keep all visible copy inside the existing six H5 message modules and maintain identical zh-CN/en-US key paths.

7. **GREEN — focused browser and component acceptance**
   - Run focused pure/component tests and the mocked 390x844 member-shell/authentication Playwright suites. Iterate only from reproduced failures.
   - Verify route surfaces, bottom-nav active state/non-overlap, all notification states, locale cookie + `html[lang]` + copy, theme class/persistence, unauthenticated redirect, and logout namespace isolation.

8. **Fresh regression and handoff**
   - H5: focused/all tests, component tests, architecture, messages, routes, typecheck, lint, build, production handler, mobile member-shell E2E, and Task 8 authentication regression.
   - Shared: UI/theme and relevant auth/http/toolkit tests/typechecks/lints.
   - Web: tests, typecheck, lint, architecture, messages, all 36 routes, build, and Start artifact.
   - Workspace: app boundaries, H5/Web cross-import scan, both Start artifacts, `git diff --check`, and scoped status/diff review.
   - If pnpm supply-chain verification hits registry `EAI_AGAIN`, use already-installed local binaries and report the aggregate gate as blocked rather than passed.
   - Check the Task 9 master-plan steps only for fresh evidence, append the ledger as `implementation complete pending independent review`, and write `task-9-report.md` separating pure/mock browser/build evidence from any real-backend evidence and remaining concerns.

## Stop conditions

- Do not guess or extend backend notification/profile contracts; re-open the Rust transport DTOs if behavior differs.
- Do not add a seventh H5 message module, cross-import Web source, place business API calls in widgets, or move app messages into shared packages.
- Do not use or persist the supplied password for mocked acceptance. Use it only if a final real-backend read/logout check is necessary, and never write it to a plan/report/log.
- Do not edit OpenResty, commit, stage, create a worktree, clean unrelated changes, or stop the protected Web/backend processes.

## Execution outcome

- All eight plan steps were executed. RED covered missing notification/account helpers, absent mobile route surfaces, missing shared theme behavior, and the stored-dark SSR hydration mismatch.
- Final GREEN evidence includes H5 Node 15/15, component 1/1, member shell 5/5, authentication regression 2/2, shared theme hydration 2/2, Web theme shortcut 1/1, app/package type and lint gates, both production builds, H5 production handler 1/1, workspace boundaries, artifacts, process isolation, and `git diff --check`.
- The final H5 object URL import uses the pure `@ooiai/stackloom-object-storage/object-ref` export. This removed accidental AWS SDK browser prebundling, reduced the H5 account chunk from about 81.8 kB to 12.3 kB, and left the reusable uploader entry intact for consumers that need it.
- Implementation is complete pending independent review. Task 10 remains the next master-plan implementation task after review acceptance.

## Fix round 1 — review findings and execution plan

Independent review returned **Not approved** with 0 Critical, 2 Important, and 1 Minor findings. The findings are technically valid against the current implementation: presentation callbacks discard rejecting `mutateAsync` Promises, notification paging is not proven across a shrinking later page and currently performs render-phase state updates, and a valid stored `light` theme is ignored when `defaultTheme="dark"`.

### F1 — rejected UI mutations must not become unhandled rejections

1. **RED:** add a real React/component or browser interaction that rejects notification mark-read/mark-all and account logout operations while observing `window`/process `unhandledrejection`. Prove the existing `void onMark*()` and `void logoutMutation.mutateAsync()` paths leak a rejection. The logout case must simultaneously prove its `finally` cleanup still clears only H5 storage, navigates to sign-in, and preserves a seeded Web token.
2. **Repair:** make the controller/event boundary consume expected mutation rejection explicitly without adding feature-local error toasts. Shared HTTP/Axios error handling remains the single error-notification owner. Keep controller ownership of async orchestration and keep views presentational.
3. **Focused GREEN:** rerun the rejection interaction and existing account helper tests. Assert zero unhandled rejections, H5 logout cleanup/navigation on remote failure, and unchanged Web storage.

### F2 — later-page last-unread transition must be one deterministic state machine

1. **RED:** extend the mobile browser test so it decrypts each notification page request and asserts the real sequence: initial page 1 uses `offset=0`; navigating to page 2 uses `offset=10`; marking its only unread item sends `/mark_read`; the subsequent backend page response returns `total=10` and an empty old offset; the UI settles on page 1 and the next request uses `offset=0`. Assert no duplicate mark submission and no stale `offset=10` fetch after the page has been clamped.
2. **RED/controller seam:** if browser timing alone cannot isolate the transition, add the smallest controller/pure orchestration test that proves the desired page transition from `{ page: 2, pageSize: 10, total: 11, itemCount: 1, unreadOnly: true }` after successful mark-read and the clamped response. The production change that makes it pass must remove render-phase setters and centralize response-driven page clamping.
3. **Repair:** replace render-time `setPreviousTotal`/`setPage` with an explicit effect or mutation-success state transition. Preserve previous data only where it prevents UI flicker; ensure one authoritative clamp rule controls `page`, query `offset`, and post-mark behavior.
4. **Focused GREEN:** verify the decrypted request sequence, one mark call, page-1 final UI, and no stale/duplicate submission. Retain loading/empty/error/populated and first-page behavior.

### F3 — stored valid theme must override either default

1. **RED:** add shared ThemeProvider coverage with `defaultTheme="dark"` and stored `light`; assert the provider state, `<html>` class, and `colorScheme` resolve to light. Watch the current implementation fail by returning dark.
2. **Repair:** make `readStoredTheme` recognize both valid stored values and fall back to `defaultTheme` only for missing/invalid storage.
3. **Focused GREEN:** rerun the complete theme provider suite, including SSR hydration and stored-dark behavior, plus the Web `d` shortcut regression.

### F4 — request identity assertions and bounded regression

1. Extend the existing member API fixtures while already decrypting requests to assert `Authorization: Bearer ...`, `X-Client-ID: STACKLOOM_H5`, and `Scope: STACKLOOM_H5` for protected profile/notification calls. Do not expose token contents in reports.
2. Run focused GREEN after each finding, then the final H5 Node/component/member-shell/auth suites, UI theme suite, object-storage/auth/http/toolkit affected gates, H5/Web typecheck/lint/architecture/messages/routes/builds, H5 production handler, Web shortcut, workspace boundary/cross-import/artifact checks, `git diff --check`, and exact 8607 process cleanup.
3. No credential-backed or live-backend run is required. Update the Task 9 report to correct the original paging evidence boundary and append the ledger as `fix round 1 complete pending re-review`. Do not commit, stage, create a worktree, edit OpenResty, or stop the protected 8606/6620 processes.

### Fix round 1 outcome

- F1 RED captured one browser `unhandledrejection` after a rejected `mark_read`. Notification and logout event boundaries now use React Query `mutate`, preserving the shared HTTP error owner without adding toasts. The final rejected-operation browser case records zero unhandled rejections; failed remote logout still clears H5, navigates to sign-in, and preserves Web storage.
- F2 browser coverage decrypts every page request and strictly asserts the complete sequence `0 -> 0 -> 10 -> 10 -> 0`: initial/filter page 1, later page, exactly one empty old later-page response after the only mark, then clamped page 1. It also asserts `mark_read=1` and final page `1 / 1`. A pure response-total seam failed before implementation. Fix round 1 initially clamped from the successful query callback; Fix round 2 supersedes that ownership below.
- F3 RED rendered dark for `defaultTheme="dark"` plus stored `light`. Valid stored `light` and `dark` now both override the default; the complete UI suite is 5 files/9 tests and the focused provider suite is 3/3.
- F4 protected member fixtures assert bearer presence plus `X-Client-ID` and `Scope` equal to `STACKLOOM_H5` without reporting token content.
- Fix round 1 is complete pending independent re-review. No live credentials/backend run, commit, stage, worktree, or OpenResty edit was performed.

## Fix round 2 — stale query completion must not own current page state

Independent re-review retained one **Important** finding: Fix round 1 made the TanStack Query `queryFn` mutate React page state. Because query functions can finish after their observer/query key is no longer current, a deferred response for the old unread filter can clamp the new all-notifications observer's page.

### F5 — pure query function and current-observer response clamp

1. **RED:** add a deferred mobile-browser regression with real encrypted request decoding. Start in unread-only page 2 (`offset=10`), hold its response with `total=10`, switch to the all filter, let all page 1 load and navigate all to page 2, then release the stale unread response. The current implementation must fail by moving the current all filter back to page 1. Assert filter state, current item/page copy, decoded `{ unread_only, offset }` sequence, and that the stale completion is the only event between all-page-2 and the unexpected clamp.
2. **Repair:** make `notificationsQuery.queryFn` pure: it may only await and return `h5NotificationApi.page(...)`. Add one `useEffect` driven solely by the current observer's `notificationsQuery.data?.total`; inside a functional `setPage`, derive the bounded page and return the existing state when `nextPage === currentPage`. The effect must never read or react to a stale query's completion because only current observer data enters it.
3. **Lint boundary:** keep the required functional clamp minimal and document the narrowly scoped React lint suppression only if the repository's `react-hooks/set-state-in-effect` rule rejects this response-to-local-state synchronization. Do not disable the rule for the file or alter unrelated code.
4. **Focused GREEN:** rerun the deferred race and prove the current all page remains page 2 after the old unread response resolves. Rerun the strict last-unread sequence `[0,0,10,10,0]`, one empty old page, one `mark_read`, rejected mutation containment, and theme provider regressions.
5. **Final regression:** H5 Node/component/member-shell/auth, H5 typecheck/lint/architecture/messages/routes/build/handler, UI theme tests and gates, relevant Web tests/typecheck/lint/build and theme shortcut, workspace boundaries/artifacts/cross-import/diff/process checks. Release task-owned 8607; preserve 8606/6620; no live credentials, stage, commit, or worktree.
6. Update this plan, Task 9 report, and ledger as `fix round 2 complete pending re-review` only after fresh GREEN evidence.

### Fix round 2 outcome

- RED held unread page 2 after the decoded request sequence `{all,0} -> {unread,0} -> {unread,10}`, switched to all, loaded `{all,0} -> {all,10}`, and showed `All 11 / page 2`. Releasing the old unread `total=10` response made the Fix round 1 query function incorrectly show `All 1 / page 1`.
- The query function is now pure and only returns the page API Promise. A response-driven effect reads only current `notificationsQuery.data?.total`; its functional updater returns the existing page unless the current response bounds it differently. One next-line lint suppression documents this intentional server-response-to-local-navigation synchronization without weakening the file rule.
- GREEN leaves the current all page 2 unchanged after the deferred unread response completes, with the decoded request list remaining exactly five entries. The original strict last-unread transition and rejected-mutation cases also remain green.
- Final gates: H5 Node 15/15 plus component 1/1, member-shell 7/7 plus authentication 2/2, UI 5 files/9 tests with theme 3/3, Web 6/6 and shortcut 1/1, H5/UI/Web typecheck/lint, H5/Web architecture/messages/routes/builds, H5 production handler, workspace boundaries/artifacts/process isolation, and diff checks pass.
- Fix round 2 is complete pending independent re-review. No live credentials/backend, stage, commit, worktree, or OpenResty change was used.
