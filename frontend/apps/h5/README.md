# `@ooiai/stackloom-h5`

The deployable TanStack Start mobile application for StackLoom. It owns its
routes, mobile views, feature controllers, and app-local messages; it must not
import source files from `apps/web`.

## Development and production

From `frontend/`:

```bash
pnpm dev:h5
pnpm --filter @ooiai/stackloom-h5 typecheck
pnpm --filter @ooiai/stackloom-h5 build
pnpm start:h5
```

Development and the production adapter default to port `8607`; the production
adapter accepts `PORT` and `HOSTNAME` overrides. Set
`STACKLOOM_START_API_PROXY` when `/apiv1/*` should be proxied to a backend
origin. OpenResty exposes the application through `h5dev.ooiai.com` in the
development environment.

Browser configuration uses `VITE_STACKLOOM_BASE_URL`,
`VITE_STACKLOOM_OSS_URL`, and `VITE_STACKLOOM_SIGNATURE_KEY` from the H5-owned
`apps/h5/.env*` files. Vite production mode uses
`apps/h5/.env.production`; process-only values such as `PORT`, `HOSTNAME`, and
`STACKLOOM_START_API_PROXY` remain deployment environment variables.
The app-local `.env` also owns the Vite development server through
`STACKLOOM_DEV_PORT`, `STACKLOOM_DEV_HOST`, and
`STACKLOOM_DEV_ALLOWED_HOST`.

## Boundaries

- The app uses the `STACKLOOM_H5` client profile and its isolated browser token
  namespace through `@ooiai/stackloom-auth`.
- Shared capability packages live in `../../packages/` (`auth`, `http`, `i18n`,
  `object-storage`, `toolkit`, and `ui`). They must not import either app.
- Keep H5 messages under `src/shared/i18n/messages/{locale}/`; do not move them
  into a shared package or reuse Web source.
- The matching production image is built by `make docker-build-h5` from this
  application's `Dockerfile`; this directory's image-only `compose.yml`
  publishes host port `8607` by default. The image's
  `io.stackloom.client-profile` label is traceability metadata; H5 source and
  `@ooiai/stackloom-auth` select and inject the HTTP profile.
