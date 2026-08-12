# Shared UI primitives

Use public `@ooiai/stackloom-ui` primitive exports before creating a feature-local
copy. Feature form layout and submit orchestration remain in the owning app's
feature slice; shared primitives remain framework-neutral in `packages/ui`.

## Choose a form primitive

| Need | Public import |
| --- | --- |
| Standard button | `@ooiai/stackloom-ui/components/ui/button` |
| Input, label, and field composition | `@ooiai/stackloom-ui/components/ui/field` |
| Input control | `@ooiai/stackloom-ui/components/ui/input` |
| Modal side panel | `@ooiai/stackloom-ui/components/ui/sheet` |

Use `Field`, `FieldLabel`, `FieldContent`, `FieldDescription`, and `FieldError`
for feature form rows so validation and helper copy stay structurally aligned.
Use a feature-local shell around `Sheet` for a mutation flow; do not put the
flow's query, mutation, or route behavior in the UI package.

Add a package primitive only when it is reusable beyond one application feature.
Do not put application routing, messages, feature state, data fetching, or auth
runtime in the UI package.
