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

Use declared exports from `@ooiai/stackloom-ui/components/ui/*`, `components/reui/*` and `components/topui/*`. Current `components.json` selects `base-nova` / `mist`; primitives use Base UI. Inspect wrapper props before copying registry/Radix examples. Read [shadcn](rules/shadcn.md), [reui](rules/reui.md) or [topui](rules/topui.md) only for the affected layer.

Web admin pages generally use a compact header, filters, table/tree work area and nearby pagination/actions. Preserve this rhythm; avoid decorative card nesting and extra summary panels without a task. H5 uses mobile lists, safe areas and touch interactions; see [H5](rules/h5.md).

Keep field labels/errors, pending buttons, focus restoration, accessible dialog titles and localized empty/error states. Render views from feature-owned state; do not move API orchestration into shared UI. Web confirmations use its existing `useAlertDialog`; H5 needs its own actual provider/primitive context.

Use [optional UI refinement](UIDESGIN.md) only when relevant. Browser evidence is needed for claims about actual interactions; source and type checks alone do not prove visual or persistence behavior. Verification scope follows AGENTS.md.
