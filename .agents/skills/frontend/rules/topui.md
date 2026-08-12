# Project UI utilities

Project-wide UI utilities are public `@ooiai/stackloom-ui` exports. Use them for
reusable visual behavior; keep Web/H5 feature-specific UI in the owning
`src/features/<feature>/ui/` directory and app shells in `src/widgets/`.

## Choose a project utility

| Need | Public import |
| --- | --- |
| Labeled field with optional help tooltip | `@ooiai/stackloom-ui/components/topui/label-field` |
| Compact label/value metadata | `@ooiai/stackloom-ui/components/topui/detail-meta-item` |
| Read-only detail sheet | `@ooiai/stackloom-ui/components/topui/detail-sheet` |
| Management page heading/action area | `@ooiai/stackloom-ui/components/topui/management-page-header` |
| Feature loading overlay | `@ooiai/stackloom-ui/components/topui/spinner-overlay` |

Use `LabelField` when a feature field needs both a label and contextual tooltip;
use the lower-level `Field*` primitives when the feature needs a custom field
layout. `DetailSheet` is for selected-record inspection, while mutation forms
use a feature-local `Sheet` shell. These components accept presentation props
only; feature controllers continue to own request and dialog state.

Before adding a package utility, verify that it is genuinely reusable across
unrelated features without application imports. Package utilities may accept
presentation props, but they do not own feature hooks, request state, routes,
application messages, or auth/runtime composition.
