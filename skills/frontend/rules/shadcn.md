# shadcn and Base UI in StackLoom

## Choose before installing

1. Search `frontend/packages/ui/src/components/` and the consuming app for a working example. Check the wrapper's exported props and `frontend/packages/ui/package.json`. Use [topui](topui.md) for existing page-level presentation and [ReUI](reui.md) for data grids and filters. Keep business composition in the feature.
2. For a missing item inspect `frontend/packages/ui/components.json`. This workspace uses `base-nova`, `mist`, Lucide, TSX, CSS variables and `rsc: false`. Its internal aliases (`#components/ui`, `#lib/cn`, `#hooks`) apply inside this package. Apps import public subpaths such as `@ooiai/stackloom-ui/components/ui/button` and `@ooiai/stackloom-ui/lib/cn`.
3. Only `@reui` has a custom registry entry here. An exported `tremor/*` subpath does not establish an `@tremor` registry. Verify the item and destination before installation. From `frontend/packages/ui/`, preview only the required item. Examples below show two independent previews of existing components. No install is needed to consume them.

```sh
pnpm dlx shadcn@latest add calendar --dry-run
pnpm dlx shadcn@latest add @reui/data-grid --dry-run
```

Inspect file targets, registry dependencies, aliases, CSS and manifest changes. Use `--diff` on the add command for conflicts. The latest CLI can differ from the pinned dev tool. If a preview would duplicate a flat module under a nested directory, break exports or overwrite unrelated components, resolve the mismatch before writing.

**Protected sources** under `src/components/ui/`, `src/components/reui/` and `src/components/tremor/` in this package may only be written by `pnpm dlx shadcn@latest add xxx` using this config, with `xxx` replaced by the requested item. Respect the repository root `AGENTS.md`. No hand fixes, copy/paste, formatter writes, forced bulk replacement or alternative generators. Inspect the resulting diff including new files and lockfile. Check affected exports, peers, app consumers and interactions. Report unresolved upstream errors separately.

## Compose with Base UI

Use the installed trigger's `render` contract. For example, in a menu with localized `actionLabel` and Lucide `EllipsisIcon`:

```tsx
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { DropdownMenuTrigger } from "@ooiai/stackloom-ui/components/ui/dropdown-menu"

<DropdownMenuTrigger
  render={<Button type="button" variant="ghost" aria-label={actionLabel} />}
>
  <EllipsisIcon aria-hidden="true" />
</DropdownMenuTrigger>
```

Keep a single interactive element. Forward injected props and refs through custom render targets, preserve composed handlers and check whether `nativeButton` is supported for a non-button target. Avoid Radix `asChild` recipes. Check keyboard opening, Escape, focus return, portal placement and accessible titles for dialogs and sheets. Keep non-submit buttons explicit inside forms.

## Forms and calendar

- Web reference under `frontend/apps/web/src/features/user-management/`: `model/use-user-mutate-form.ts` memoizes defaults by user and a Zod schema by mode and translator, validates via `useForm({ validators: { onSubmit: schema }, … })` and awaits the submit callback. Keep wire conversion in the feature. Test edit → unrelated rerender → invalid submit → correction → create for stale values.
- In `ui/user-mutate-form-fields.tsx`, `form.Field` drives the control. Derive invalid state from `field.state.meta.isTouched && !field.state.meta.isValid`, connect the label and input, pass `invalid` to `LabelField`, `aria-invalid` to the control and metadata errors to `FieldError`. Bind blur and change using the control's real callback signature. Both apps' signin controllers use controlled values and Zod. See [signin](signin.md).
- For dates inspect `frontend/packages/ui/src/components/ui/calendar.tsx` and `frontend/apps/web/src/features/tenant-management/ui/tenant-mutate-form-fields.tsx`. Use installed Day Picker 10 slot names such as `month_grid`. Preserve locale, selection mode, clear behavior and the DTO's date/time convention.

[CLI options](https://ui.shadcn.com/docs/cli) · [Monorepo](https://ui.shadcn.com/docs/monorepo) · [Base UI composition](https://base-ui.com/react/handbook/composition) · [Form validation](https://tanstack.com/form/latest/docs/framework/react/guides/validation)
