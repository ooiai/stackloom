# ReUI and TanStack Table v9

`@reui` is a shadcn registry namespace mapped to `https://reui.io/r/{style}/{name}.json` in `frontend/packages/ui/components.json`. `@reui/data-grid` names a registry item. Import installed modules via `@ooiai/stackloom-ui/components/reui/*`. Follow [protected installation](shadcn.md) for missing components. Registry examples can differ from local filenames, types and version.

## Server-paginated Web list

Follow `frontend/apps/web/src/features/user-management/`. Start with `model/use-users-controller.ts` for request ownership, `ui/users-page-columns.tsx` for column definitions and `ui/users-page-container.tsx` for rendering. The following excerpt assumes the existing page props and memoized columns:

```tsx
import { useTable } from "@tanstack/react-table"
import { dataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"

const table = useTable({
  features: dataGridFeatures,
  columns,
  data: users,
  getRowId: (row) => row.id,
  manualPagination: true,
  pageCount: Math.max(1, Math.ceil(total / pagination.pageSize)),
  state: { pagination },
  onPaginationChange: (updater) =>
    onPaginationChange(typeof updater === "function" ? updater(pagination) : updater),
})
```

- Use `ColumnDef<DataGridFeatures, UserData>[]` and `DataGridTableInstance<T>` where a panel accepts the grid's table. Import grid types from the same module as `dataGridFeatures`. Do not combine v8 `useReactTable` or `getCoreRowModel()` recipes with the v9 bundle. Pair each controlled state value with its updater, including `columnOrder` when used. Keep stable IDs independent of locale and row position.
- Send `limit = pageSize`, `offset = pageIndex * pageSize`. Page two at size ten sends offset ten. Pass server total to `DataGrid recordCount`, current page rows to the table. Keep `DataGridTable` inside `DataGridContainer` and the ReUI `ScrollArea` with a horizontal `ScrollBar`. Place `DataGridPagination` inside the provider when records exist. Preserve localized loading and empty states.
- Keep `Filter<T>[]`, operators and translated labels aligned with `ui/users-page-filters.tsx`. Map supported values to the API, reset page index on change/clear, and include debounced params in the [query key](stores.md). Do not present a sort of one page as a global sort. Check row actions against the current permissions and row identity during refetch.
- For a visibility menu, supply a localized string `meta.headerTitle` when the header is JSX. Check the installed label resolver for string header and ID fallbacks. Grid `i18n` supplies defaults. Explicit pagination label props take precedence. Check both locales including accessible labels.

## Other shapes and regressions

Tree/detail views such as `dictionary-management/ui/dicts-page-container.tsx` and the storage browser supply their own rows. Preserve `manualPagination: true` where the feature owns the visible set. Test more than ten children or items to catch accidental client slicing. Keep H5's [mobile list](h5.md) pattern for the inbox.

Check empty, next page, filter reset, last-row removal and permitted/denied actions as affected. Verify the network parameters separately from displayed rows. For upstream lint failures retain official files and lint rules, report failing paths and counts from the current run. Never edit protected code to clear diagnostics.

[ReUI registry](https://reui.io/docs/registry) · [Base Data Grid](https://reui.io/docs/components/base/data-grid) · [Table migration](https://tanstack.com/table/latest/docs/framework/react/guide/migrating)
