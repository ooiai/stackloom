# Utilities, navigation and permissions

Place private helpers in the feature's `lib/`; app-neutral utilities in app `shared/lib/`; reusable cross-app mechanics in existing packages when justified. Business entity helpers belong to their entity slice. Do not create global `src/lib` or `src/hooks` buckets.

## Current owners

| Concern | Repository path |
| --- | --- |
| Exact permission matching | `frontend/apps/web/src/shared/lib/permission/permissions.ts` |
| Permission/header query readiness | `frontend/apps/web/src/entities/account/model/` |
| Menu contracts/API and tree helpers | `frontend/apps/web/src/entities/navigation/` |
| Admin current-menu query and shell | `frontend/apps/web/src/widgets/admin-shell/` |
| Member navigation | `frontend/apps/web/src/widgets/member-shell/` |
| Safe redirects | Each app's `src/shared/routing/return-to.ts` |
| Shared token/password mechanics | `frontend/packages/auth/src/` |
| Generic hooks | `frontend/packages/toolkit/src/` |
| Object reference/upload mechanics | `frontend/packages/object-storage/src/` |

Admin navigation reads current menus through `navigationApi.listCurrentMenus()` and the shell's `useCurrentMenus`. Do not add an item to a static compatibility list and claim a permitted route exists. Verify backend menu/permission data and route registration together. Member/H5 navigation follows its own current implementation.

Use exact backend-issued permission codes, not inferred prefixes. Keep feature action-to-permission maps beside the feature; shared permission helpers own matching/readiness, not every feature's policy. A hidden button does not enforce server authorization.

For example, `SYSTEM:MONITOR:CLUSTER_METRICS` is an exact action. Check loading, denied and allowed states. `hasPerm` uses set membership, `hasAnyPerm` uses `some` and `hasAllPerms` uses `every`. An empty required list therefore passes the last check. Do not convert an unresolved policy into an empty list. Trace the [backend permission seed](../../backend/rules/sqlx.md#permission-seeds) and check restricted queries as well as button visibility.

For known destinations use [typed routes](routing.md). Backend-supplied menu links require the runtime adapter. Use existing date, text, clipboard and storage helpers where semantics match. Keep browser globals guarded for SSR. Avoid promoting single-use helpers into shared code or copying a utility into another feature to bypass import boundaries. Consult [runtime](runtime.md) for environment ownership.
