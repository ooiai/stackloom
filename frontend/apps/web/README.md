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
`admindev.ooiai.com` development-host support. Set
`STACKLOOM_START_API_PROXY` when the development server should proxy `/apiv1/*`
to a backend origin.

Browser configuration uses the namespaced `VITE_STACKLOOM_BASE_URL`,
`VITE_STACKLOOM_OSS_URL`, and `VITE_STACKLOOM_SIGNATURE_KEY` variables from the
Web-owned `apps/web/.env*` files. Vite production mode uses
`apps/web/.env.production`; process-only values such as `PORT`, `HOSTNAME`, and
`STACKLOOM_START_API_PROXY` remain deployment environment variables.
The app-local `.env` also owns the Vite development server through
`STACKLOOM_DEV_PORT`, `STACKLOOM_DEV_HOST`, and
`STACKLOOM_DEV_ALLOWED_HOST`.

## Boundaries

- Web uses the `STACKLOOM_WEB` client profile and its isolated browser token
  namespace through `@ooiai/stackloom-auth`.
- `apps/web` owns Web routes, views, feature controllers, and messages. It must
  not import source files from `apps/h5`.
- Shared capability packages live in `../../packages/` (`auth`, `http`, `i18n`,
  `object-storage`, `toolkit`, and `ui`) and must not import application source.
- The matching production image is built by `make docker-build-web` from this
  application's `Dockerfile`; this directory's image-only `compose.yml`
  publishes host port `8606` by default. The image's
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
