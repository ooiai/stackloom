# TanStack Start routes and URL state

Use the owning app's `src/router.tsx`, `src/routes/__root.tsx` and `vite.config.ts`. The project adapts FSD to file routing. Route modules handle framework concerns. The public feature page composes its controller, view and dialogs. Widgets own shared layout. See [import direction](architecture.md).

## Choose the route shape

| Relative to the app's `src/routes/` | Router ID | Browser URL and responsibility |
| --- | --- | --- |
| Web `_admin/route.tsx` | `/_admin` | Pathless shell, renders the matching child via `Outlet` |
| Web `_admin/upms/users.tsx` | `/_admin/upms/users` | `/upms/users`, validates pagination and renders `UsersPage` |
| Web `_admin/biz/stats/route.tsx` | `/_admin/biz/stats` | `/biz/stats` redirects to overview, preserving search. Child paths render through the outlet. |
| Web `_admin/tools/notifications/route.tsx` | `/_admin/tools/notifications` | The parent has its own page and switches to the outlet for children. |
| H5 `_authenticated/route.tsx` | `/_authenticated` | Pathless client guard and mobile shell |
| H5 `_authenticated/index.tsx` | `/_authenticated/` | `/` inside the protected shell |
| H5 `signin.tsx` | `/signin` | Public signin, validates search and passes the return destination to the feature |

Group siblings with directories. A plain folder such as `upms/` contributes a URL segment and needs no component. Create `route.tsx` only for an actual parent, layout, guard or redirect. Use `index.tsx` for a distinct index child and `$id.tsx` for a dynamic segment. Keep simple leaves as files. A new pathless parent changes route IDs and inheritance even when the visible URL stays the same. Keep non-route code in its owning slice.

## Navigation and rendering

- Use Router `Link to`, `redirect` and typed parameters for known destinations. For runtime menu URLs inspect Web `src/shared/routing/link.tsx` and `navigationOptions`. Preserve external links, downloads, hashes and the caller's search policy. Use each app's `return-to.ts` for untrusted redirects.
- Web `search.ts` preserves strings and repeated keys. Put route validation in `validateSearch` and feature interpretation in its codec. `useRouteSearchState` updates owned keys with replace semantics. `useRouteSearchDraft` reconciles in-progress input with external navigation. Check a pasted URL, pagination/filter reset and back/forward. Avoid converting opaque IDs or silently discarding unrelated keys.
- Both routers can preload on intent. Loaders and `beforeLoad` may run before a click or during SSR. Keep writes and irreversible actions in explicit mutations. Read browser-only storage after the app's mount guard. For request-only work see H5 `src/shared/i18n/request-locale.ts` and its `createServerFn`. Keep server-only imports out of browser execution. Root providers must also cover not-found and error UI.

Example: open `/upms/users?page=2&size=10`. `frontend/apps/web/src/shared/routing/pagination-search.ts` maps it to `pageIndex: 1` and `pageSize: 10`. The users controller sends `offset: 10` and `limit: 10` through `frontend/apps/web/src/features/user-management/api/user.api.ts` to POST `/apiv1/base/users/page`. Follow `backend/crates/api-http/src/base/users/` and `backend/crates/infra-base/src/user/repo.rs` for server behavior. Writing the default size omits `size`. The codec accepts sizes from 1 to 100 and defaults to 10 for out-of-range input. Check the normalized URL and the [grid request](reui.md) together. Web `scripts/tanstack-state.test.mjs` exercises codec bounds. `e2e/routing.spec.ts` exercises search drafts, browser history and the users controller. Use the [H5 guard tests](h5.md#verification) for mobile redirects.

## Adding or moving a route

1. Trace the parent, public destination, navigation and permission consumers. For new Web modules only, the optional root command `sh frontend/apps/web/scripts/new_frontend_module.sh p=admin/upms table=orders` writes a starter route and feature. Inspect output paths before running. Complete placeholders, real contracts and localized actions within scope.
2. Update Web `frontend/apps/web/route-manifest.json` when the URL set changes. H5 `frontend/apps/h5/scripts/check-routes.mjs` asserts exact route IDs, parents and URLs. Update only intentionally changed contracts. A folder-only move should preserve the original URL and parent behavior.
3. Generate via the app's normal Vite dev or build entrypoint and review tracked `src/routeTree.gen.ts`. `frontend/scripts/read-app-routes.mjs` generates against a temporary copy. `check:routes` validates source structure without refreshing the tracked tree. Web compares URL sets, so inspect the parent chain separately.
4. From `frontend/` choose the affected app's `check:routes`, `check:architecture` and `typecheck`. For interaction changes use Web `e2e/routing.spec.ts` or H5 `e2e/authentication.spec.ts` and `e2e/member-shell.spec.ts` as relevant. Verify direct load and client navigation where both matter.

[File conventions](https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions) · [Start execution environments](https://tanstack.com/start/latest/docs/framework/react/guide/code-execution-patterns) · [FSD overview](https://feature-sliced.design/docs/get-started/overview)
