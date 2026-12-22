# UI and interaction guidance

This is a reference loaded through [frontend SKILL](SKILL.md), not a separate discovered skill. Use it when changing visual structure or interaction; preserve unrequested layout, density, action order and visibility.

## Choose the current local reference

| Work | Reference |
| --- | --- |
| Web CRUD list/sheet | `frontend/apps/web/src/features/user-management/ui/` |
| Web tree/detail workspace | `frontend/apps/web/src/features/dictionary-management/ui/` |
| Web menu/tenant hierarchy | Matching management feature under `frontend/apps/web/src/features/` |
| Web shell | `frontend/apps/web/src/widgets/admin-shell/` or `member-shell/` |
| H5 mobile chrome/list | `frontend/apps/h5/src/widgets/mobile-shell/`, `frontend/apps/h5/src/features/notifications/ui/` |
| Auth | Owning app's `src/features/authentication/ui/` |

Local code and the user's design request take priority over unrelated external screenshots or another repository's layout. Do not impose CRUD styling on marketing pages or desktop density on H5.

## Shared design system

Choose a public subpath under `@ooiai/stackloom-ui/components/`. Inspect installed props first.

| Need | Owner and example |
| --- | --- |
| Input, trigger, dialog, sheet, calendar | [shadcn / Base UI](rules/shadcn.md) e.g. `ui/dropdown-menu` |
| Columns, filters, scrolling and pagination | [ReUI](rules/reui.md) e.g. `reui/data-grid` |
| Shared page header, name, field and empty state | [topui](rules/topui.md) e.g. `topui/label-field` |
| Ranked endpoint bars | `tremor/bar-list`, consumed in [monitoring](../backend/rules/monitoring.md) |
| Domain actions, data binding, local layout | Owning app feature or widget, outside protected UI directories |

Both apps import `@ooiai/stackloom-ui/styles/globals.css` from `src/app/styles/globals.css`. Check Tailwind 4 `@source "../components"`, `@theme inline` and `.dark` in `frontend/packages/ui/src/styles/globals.css`. Reuse semantic tokens. Use complete class strings in variant maps so scanning finds them. Follow existing CVA variants and `cn` (clsx + tailwind-merge). Scope one-screen styles to the view. A token change can affect both apps, focus rings, portals and dark mode.

Web admin pages generally use a compact header, filters, table/tree work area and nearby pagination/actions. Preserve this rhythm; avoid decorative card nesting and extra summary panels without a task. H5 uses mobile lists, safe areas and touch interactions; see [H5](rules/h5.md).

Keep field labels/errors, pending buttons, focus restoration, accessible dialog titles and localized empty/error states. Render views from feature-owned state; do not move API orchestration into shared UI. Web confirmations use its existing `useAlertDialog`; H5 needs its own actual provider/primitive context.

Use [optional UI refinement](UIDESGIN.md) only when relevant. Browser evidence is needed for claims about actual interactions; source and type checks alone do not prove visual or persistence behavior. Verification scope follows AGENTS.md.
