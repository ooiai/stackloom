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
origin. No H5 public domain or OpenResty route is configured, so direct-port
access is the supported deployment boundary for now.

## Boundaries

- The app uses the `STACKLOOM_H5` client profile and its isolated browser token
  namespace through `@ooiai/stackloom-auth`.
- Shared capability packages live in `../../packages/` (`auth`, `http`, `i18n`,
  `object-storage`, `toolkit`, and `ui`). They must not import either app.
- Keep H5 messages under `src/shared/i18n/messages/{locale}/`; do not move them
  into a shared package or reuse Web source.
- The matching production image is `docker/frontend/Dockerfile.h5`; Compose
  service `frontend-h5` publishes host port `8607` by default. The image's
  `io.stackloom.client-profile` label is traceability metadata; H5 source and
  `@ooiai/stackloom-auth` select and inject the HTTP profile.
