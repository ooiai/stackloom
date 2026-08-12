# `@ooiai/stackloom-web`

The deployable TanStack Start application for StackLoom.

## Development

From `frontend/`:

```bash
pnpm dev:web
pnpm typecheck
pnpm --filter @ooiai/stackloom-web build
pnpm start:web
```

The app runs on port `8606` by default and retains
`stackloomdev.ooiai.com` development-host support. Set
`STACKLOOM_START_API_PROXY` when the development server should proxy `/apiv1/*`
to a backend origin.

Browser configuration uses the namespaced `VITE_STACKLOOM_BASE_URL`,
`VITE_STACKLOOM_OSS_URL`, and `VITE_STACKLOOM_SIGNATURE_KEY` variables from the
frontend workspace environment.

## Boundaries

- Web uses the `STACKLOOM_WEB` client profile and its isolated browser token
  namespace through `@ooiai/stackloom-auth`.
- `apps/web` owns Web routes, views, feature controllers, and messages. It must
  not import source files from `apps/h5`.
- Shared capability packages live in `../../packages/` (`auth`, `http`, `i18n`,
  `object-storage`, `toolkit`, and `ui`) and must not import application source.
- The matching production image is `docker/frontend/Dockerfile`; Compose service
  `frontend` publishes host port `8606` by default. The image's
  `io.stackloom.client-profile` label is traceability metadata; Web source and
  `@ooiai/stackloom-auth` select and inject the HTTP profile.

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
