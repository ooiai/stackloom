# Frontend layers and feature ownership

Reference `frontend/scripts/check-app-boundaries.mjs` for enforced rules. Both apps have the following dependency direction:

```text
app -> routes -> widgets -> features -> entities -> shared
```

Each layer may use lower layers. `routes/__root.tsx` importing app providers/styles is the existing composition exception. Modules outside this diagram need their actual framework role inspected; do not generalize the exception to feature code.

## Isolation and public APIs

- Widget, feature and entity slices at the same layer cannot import sibling slices, even through a public index. Compose their outputs in a higher layer; move genuinely shared lower-level contracts to an appropriate owner.
- External consumers import slices through `@/features/<slice>`, `@/entities/<slice>` or `@/widgets/<slice>` backed by `index.ts`. Do not deep-import another slice's `model`, `api`, `ui` or `lib`, including via relative paths.
- Within a slice, use its internal modules normally. Expose only the public contract needed by consumers; avoid cycles and indiscriminate re-exports.
- `shared` cannot import features/entities/widgets/routes/app. Packages cannot import app aliases or source; apps cannot import each other. See [monorepo](monorepo.md).

## Routes and features

Before adding a path, helper or public export, inspect the owning slice and reuse its exact existing names where semantics match. Do not invent a synonymous hook or duplicate API because an example uses another name.

Follow [file routes and URL state](routing.md). For example, `frontend/apps/web/src/routes/_admin/upms/users.tsx` validates search and imports `UsersPage` from `@/features/user-management`. The feature coordinates the list, edit sheet and role assignment. A route may compose multiple sibling feature exports. A feature may not reach into a sibling for its controller. Reusable account data comes from `@/entities/account`.

Decide where state survives. Bookmarkable pagination belongs to validated search when the route owns it. A draft stays local until applied. Server records belong in Query, edit values in the form, and temporary dialog state in the controller. Avoid maintaining two writable copies of the same state.

Feature slices use `api/` for requests/contracts, `model/` for state/controller hooks, `ui/` for views and `lib/` for private pure helpers when needed. Do not create empty folders or fixed file counts. Existing examples:

- `frontend/apps/web/src/features/user-management/`: paginated CRUD, mutate sheet, assign roles.
- `frontend/apps/web/src/features/dictionary-management/`: tree/detail interaction.
- `frontend/apps/web/src/features/log-explorer/`: related read/detail views.
- `frontend/apps/web/src/features/storage-browser/`: storage workflow.
- `frontend/apps/h5/src/features/notifications/`: mobile inbox.

## State and forms

Controllers own query keys, mutations, filter/page/selection state, dialog lifecycle and invalidation. Views render state and emit events; keep columns and payload builders with the owning feature. Secondary assign flows may use a focused hook/dialog, without imposing that split on trivial interactions.

Preserve filter/page reset behavior, selection clearing, unsaved values and mutation pending state. Keep TanStack Form defaults stable for the editing entity; reason through open-edit -> rerender -> submit -> create when changing reset/default behavior. Do not reset forms on unrelated data refreshes.

Web CRUD uses TanStack Form and Zod; H5 currently uses controlled forms with Zod for signin. Do not force a library migration during an unrelated edit. Keep API field/ID semantics in payload builders. Permission readiness and exact code matching remain distinct from presentation; backend authorization is still required.

Do not manually edit `routeTree.gen.ts` as an authored route source. Use the existing route generation/check workflow and inspect any generated diff. Legacy top-level `hooks`, `stores`, `types`, `lib`, `providers` and removed framework imports are rejected by the boundary checker.

## Documentation

Document public hooks/components/contracts when inputs, state ownership, side effects or caller obligations are non-obvious. Explain permission, hydration, form-reset and cache decisions near their implementation. Update comments when behavior changes; avoid boilerplate descriptions of trivial assignments, a fixed comment quota or restating JSX. Keep exported documentation with its owning slice/package.
