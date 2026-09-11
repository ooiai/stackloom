# Frontend App Environment Isolation Plan

## Goal

Make Web and H5 own their Vite environment files instead of sharing `frontend/.env`, while preserving the current development values and keeping runtime/process-only variables outside browser configuration.

## Assumptions and boundaries

- Web remains on development port 8606 and H5 on 8607 through each app's Vite/start-server defaults; `PORT` is not duplicated into browser env files.
- Both applications currently use the same public API, OSS, and signature values, but each receives its own copy so they can diverge later without cross-app coupling.
- Vite mode files use the standard `.env.production` name; the obsolete tracked `.env.prod` files are replaced.
- `frontend/packages/*` remain environment-agnostic and receive configuration only through application composition.
- No backend, OpenResty, Docker port, auth profile, token namespace, or unrelated frontend source is changed.

## Steps and verification

1. Add/adjust configuration contract tests so Web and H5 require their own app directory as `envDir` and reject the shared workspace root.
   - Verify RED: focused Web/H5 Vite configuration tests fail against the current `workspaceRoot` implementation.
2. Change each Vite configuration to load environment values from its application directory and keep the API proxy behavior unchanged.
   - Verify GREEN: focused configuration tests pass and each resolved Vite config reports its own app directory.
3. Move the existing public Vite values from `frontend/.env` into both app-local `.env` files; replace `.env.prod` with standard `.env.production` files and update ignore/documentation wording.
   - Verify: shared env file is absent; both app files contain only the intended Vite variables; production filenames are standard; no shared/package env reads remain.
4. Run affected and workspace gates.
   - Verify: Web/H5 focused tests, `pnpm check:architecture`, `pnpm check:messages`, `pnpm check:routes`, `pnpm typecheck`, Web build, H5 build, and `git diff --check` pass.

## Success criteria

- Web reads `frontend/apps/web/.env*`; H5 reads `frontend/apps/h5/.env*`.
- Neither app reads `frontend/.env` through `envDir` or `loadEnv`.
- The current API/OSS/signature development behavior is preserved independently in both apps.
- No `.env.prod` files remain; `.env.production` is used for production mode.
- All affected validation passes without changing unrelated dirty worktree content.

## Implementation result

- RED: Web and H5 configuration tests resolved `envDir` to `frontend/` instead of their application roots.
- GREEN: Web resolves `apps/web`, H5 resolves `apps/h5`; focused tests pass 2/2 and 3/3 respectively.
- Local environment migration: the ignored `frontend/.env` was removed and its three public Vite values were copied into the ignored `apps/web/.env` and `apps/h5/.env`. The obsolete tracked `.env.prod` files were replaced by app-local `.env.production` placeholders. The existing root ignore rule already covers local `.env` files, so no ignore-rule change was required.
- Fresh verification: both apps load all three public values in development and production modes; forced typecheck 8/8, architecture/boundaries 3/3, messages 2/2, routes 2/2, tests 8/8, and lint 7/7 passed with zero Turbo cache. Web and H5 production builds passed. Lint retains two pre-existing UI virtual-grid warnings and zero errors.

## Follow-up: app-local development server settings

### Goal

Move each Vite development server's port, bind host, and single allowed host from TypeScript literals into that application's ignored `.env`, without exposing those server-only values to browser code or changing production Start/OpenResty behavior.

### Steps and verification

1. Change the Web/H5 Vite contract tests to inject distinct `STACKLOOM_DEV_PORT`, `STACKLOOM_DEV_HOST`, and `STACKLOOM_DEV_ALLOWED_HOST` values and require the resolved server config to use them.
   - Verify RED: current hard-coded server configuration ignores the injected values.
2. Add the three unprefixed variables to each app-local `.env` and have each Vite config consume them.
   - Web values: 8606, `0.0.0.0`, `stackloomdev.ooiai.com`.
   - H5 values: 8607, `0.0.0.0`, `h5dev.ooiai.com`.
   - Verify GREEN: focused tests pass with injected alternate values and normal development config resolves the app-local values.
3. Update app READMEs and run affected frontend verification.
   - Verify: Web/H5 tests, typecheck, architecture, lint, builds, environment scans, and `git diff --check` pass.

### Boundaries

- Use unprefixed names so Vite does not expose these values through `import.meta.env`.
- Do not reuse `PORT`/`HOSTNAME`: those remain production Start process variables and are not automatically read from Vite `.env` files by the Node adapter.
- Do not add multiple-host parsing for the current one-host requirement.

### Follow-up result

- RED: injected Web/H5 values `18606`/`18607` were ignored and the tests received hard-coded `8606`/`8607`.
- GREEN: both configs now read the three unprefixed app-local variables; Web focused tests pass 2/2 and H5 focused tests pass 3/3, including injected alternate values.
- Normal development resolution is Web `8606`, `0.0.0.0`, `stackloomdev.ooiai.com`; H5 `8607`, `0.0.0.0`, `h5dev.ooiai.com`.
- A concurrent duplicate hard-coded H5 `allowedHosts` entry was detected because it overrode the environment value; only that duplicate was removed. The existing H5 proxy fallback to `http://h5dev.ooiai.com` was preserved.
- Fresh verification passed: typecheck 8/8, architecture/boundaries 3/3, messages 2/2, routes 2/2, tests 8/8, lint 7/7 with zero errors and two pre-existing UI warnings, and both production builds. The focused literal scan and `git diff --check` pass.
