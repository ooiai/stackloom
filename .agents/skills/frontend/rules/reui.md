# reui wrappers

Wrappers live in `frontend/packages/ui/src/components/reui/`; import through `@ooiai/stackloom-ui/components/reui/*`. Use existing data-grid, filters, pagination, columns and field wrappers when they fit the feature. Registry examples are inputs to adapt, not app architecture.

Reference Web `user-management` for lists and `dictionary-management` for tree/detail. Query/filter/selection/mutation state stays in the feature controller; columns and filter views remain feature-owned. Route files compose feature exports. Preserve server pagination, sorting, row identity and selection semantics.

Localize filter labels, table headers, empty states and actions. Keep readable density and keyboard/focus behavior. Avoid rendering a desktop grid in H5 when the existing mobile list fits the task.

Change shared wrappers only when the desired behavior is actually shared or necessary for the requested feature. Inspect affected consumers and use supported Base UI wrapper contracts. Do not introduce obsolete `@workspace` imports, app-local wrapper copies or raw registry files with unresolved dependencies.
