# Shared UI wrappers

Use public `@ooiai/stackloom-ui` exports for reusable UI primitives and wrappers.
Keep grid/table orchestration in the owning app feature UI/model, with columns
and filters colocated with that feature. Localize feature labels through the
owning app's messages.

## Choose a data-maintenance component

| Need | Public import |
| --- | --- |
| Paginated/sortable data table state and container | `@ooiai/stackloom-ui/components/reui/data-grid` |
| Table rendering | `@ooiai/stackloom-ui/components/reui/data-grid-table` |
| Table pagination | `@ooiai/stackloom-ui/components/reui/data-grid-pagination` |
| Filter bar and filter definitions | `@ooiai/stackloom-ui/components/reui/filters` |
| Read-only record and JSON inspection | `@ooiai/stackloom-ui/components/topui/detail-sheet` |

Use `DataGrid` with `DataGridTable` and `DataGridPagination` for management
lists; pair it with `Filters` when the feature has filter state. Use
`DetailSheet` for selected-record inspection rather than growing an inline raw
JSON panel. Keep the feature's query/controller state outside these presentation
components.

Do not copy wrapper source into a feature or place feature state in `packages/ui`.
Changes to `packages/ui` must be reusable across applications and must not import
application routes, features, entities, providers, messages, HTTP, or auth
runtime.
