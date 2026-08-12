---
name: frontend-ui
description: Use when changing StackLoom Web or H5 visual structure, interaction design, feature UI, or shared UI package components.
user-invocable: false
---

# StackLoom frontend UI

Use the component that matches its ownership: app feature UI in
`apps/<app>/src/features/<feature>/ui`, application shells in
`apps/<app>/src/widgets`, and reusable primitives/wrappers in `packages/ui`.
Do not move application views into a package simply because Web and H5 need a
similar screen.

## Component choice

| Need | Use |
| --- | --- |
| Generic primitive | public `@ooiai/stackloom-ui` component |
| Reusable project UI behavior | `packages/ui`, after proving it applies beyond one feature |
| Web/H5 feature view | owning app's `src/features/<feature>/ui/` |
| App shell | owning app's `src/widgets/` |

`packages/ui` is framework-neutral: it must not import an application's routes,
features, entities, app providers, messages, HTTP client, or auth runtime.

## Admin and maintenance UI

For Web maintenance pages, preserve the established work-oriented rhythm:

- title and a short muted description; one primary action in the header;
- filters followed directly by a compact, scan-friendly table and pagination;
- compact contextual row actions, with destructive actions secondary;
- tree/detail pages use a hierarchy work area and a focused detail/children
  panel rather than dashboard cards.

Prefer information hierarchy and spacing over nested cards, decorative shadows,
large headers, or promotional empty states. In forms and dialogs, place the
important fields first, keep stable groups compact, and use direct action labels.

## Reuse test

Place UI in `packages/ui` only when the same package-level component serves at
least two unrelated application features without importing application behavior.
Otherwise keep it feature-local. Similar screens may share a package primitive,
but retain their own view/controller and app-local messages.

## Before editing

Read `rules/architecture.md` with this skill. Validate package/app boundaries
with `pnpm check:architecture` from `frontend/` after changing imports.
