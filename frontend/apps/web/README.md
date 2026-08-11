# `@ooiai/stackloom-web`

The deployable TanStack Start application for StackLoom.

## Development

From `frontend/`:

```bash
pnpm dev
pnpm typecheck
pnpm build
```

The app runs on port `8606` by default. Set `STACKLOOM_START_API_PROXY` when the
development server should proxy `/apiv1/*` to a backend origin.

Browser configuration uses the namespaced `VITE_STACKLOOM_BASE_URL`,
`VITE_STACKLOOM_OSS_URL`, and `VITE_STACKLOOM_SIGNATURE_KEY` variables from the
frontend workspace environment.

## Structure

- `src/routes/` — TanStack file-based routes; route files stay thin.
- `src/features/` — feature-local API contracts, models/controllers, and UI.
- `src/entities/` — domain concepts shared by multiple features.
- `src/widgets/` — application-shell compositions.
- `src/shared/` — HTTP, i18n, routing, and focused framework adapters.
- `../../packages/ui/` — shared shadcn/reui/topui components.

Use `scripts/new_frontend_module.sh` to create a feature-first scaffold:

```bash
sh scripts/new_frontend_module.sh p=admin table=orders
```
