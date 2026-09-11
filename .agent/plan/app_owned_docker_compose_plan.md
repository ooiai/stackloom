# App-Owned Docker and Compose Plan

## Goal

Make Web, H5, and Backend independently deployable from their owning directories. Each app owns a `Dockerfile` and an image-only `compose.yml`; Docker image builds are owned by the repository root `Makefile`, never by Compose.

## Verified baseline

- Web and H5 are separate TanStack Start applications that emit `apps/<app>/dist/server/server.js` and run through their own `scripts/start-server.mjs` adapter.
- Frontend is a pnpm/Turbo workspace pinned to Node `24.14.0` and pnpm `11.17.0`.
- Web/H5 production env ownership is app-local through `.env.production`; each file contains the public Vite values for its own deployment domain.
- Backend builds the `monolith` Rust binary and has `backend/config.yml.prod`. The workspace patches `neocrates` from the sibling checkout, so the backend Makefile build must provide it as a BuildKit named context.
- Legacy deployment lives under `docker/frontend/` and `docker/monolith/`; both Compose files currently contain `build:` and therefore conflict with the requested boundary.
- The worktree already contains user-owned frontend environment/domain changes. Preserve those changes and integrate the deployment work with them.

## Architecture decisions

1. Ownership:
   - `frontend/apps/web/{Dockerfile,compose.yml}` owns Web delivery.
   - `frontend/apps/h5/{Dockerfile,compose.yml}` owns H5 delivery.
   - `backend/{Dockerfile,compose.yml}` owns monolith delivery.
2. All Compose services use only `image:` references. No Compose file may contain `build:`.
3. Root `Makefile` owns `docker build` commands and exposes individual and aggregate build/up/down targets.
4. Web/H5 Docker builds use repository root as context so workspace packages and lockfiles remain available. Each builder copies its own `.env.production` to `.env` before `vite build`; the runner also contains that `.env` for auditable image contents.
5. `.dockerignore` excludes local `.env` files and admits only Web/H5 `.env.production`, preventing ignored development credentials from entering build context.
6. Backend Docker build uses `--build-context neocrates=../neocrates`; this stays in Makefile, not Compose. Runtime mounts `backend/config.yml.prod` as `/app/config.prod.yml` read-only.
7. Replace rather than duplicate the legacy `docker/frontend` and `docker/monolith` deployment artifacts. Update source tests and English/Chinese documentation to the new canonical paths and commands.
8. Default local image references are `stackloom-web:latest`, `stackloom-h5:latest`, and `stackloom-backend:latest`, all overrideable through Make variables and matching Compose environment variables.

## Implementation steps and verification

1. Add Web/H5 Dockerfiles and image-only Compose files.
   - Verify Dockerfiles use Node/pnpm pins, build the correct workspace filter, copy `.env.production` to `.env`, run as non-root, and expose port 3000.
   - Verify each Compose file resolves with `docker compose config` and contains no resolved `build` key.
2. Add Backend Dockerfile and image-only Compose file.
   - Verify release `monolith` build, non-root runtime, production config mount, port 6620, and `/ping` healthcheck.
3. Add Makefile image variables and `docker-build-{web,h5,backend}`, aggregate `docker-build`, plus matching `docker-up/down-*` targets.
   - Verify `make -n` shows root-context frontend builds, named `neocrates` backend context, and Compose commands with explicit image references.
4. Remove legacy deployment files and update docs/tests/config paths.
   - Verify no repository reference to `docker/frontend`, `docker/monolith`, `Dockerfile.h5`, or obsolete image names remains.
5. Run repository checks and real container checks.
   - Frontend: `pnpm check:architecture`, `pnpm check:messages`, `pnpm check:routes`, `pnpm typecheck`, focused tests/builds.
   - Backend: formatting, check, and relevant config tests.
   - Docker: build all three images through Makefile; inspect labels/files/users; start each image with its Compose and verify health/HTTP behavior where dependencies permit.

## Completion rule

Do not claim completion until all three canonical Dockerfiles and Compose files exist, every Compose is image-only, Makefile builds all images, production env copying is proven inside both frontend images, legacy deployment references are removed, static gates pass, and real image builds have fresh evidence. If backend runtime cannot become healthy because its configured external PostgreSQL/Redis are unavailable, distinguish successful image/container construction from the external dependency blocker.

## Verification outcome

- All three Compose files resolve successfully and are the only Compose files left in the repository; none contains a `build:` key.
- `make -n docker-build docker-up docker-down` resolves to the intended root-context builds and per-app Compose commands.
- Web, H5, and Backend images were freshly built through their Makefile targets.
- Docker's `build --check` reports no warnings for all three Dockerfiles.
- Image inspection proves Web/H5 run as `node`, Backend runs as UID/GID `10001`, and the required build artifacts/config files exist.
- SHA-256 comparison proves each frontend image's app-local `.env` is byte-identical to its source `.env.production`.
- Web and H5 Compose services reached `healthy` on isolated verification ports and returned HTTP 200; the verification containers and networks were removed afterward.
- Frontend architecture/message/route checks, typecheck, tests, and lint pass. Backend format checks for the touched Rust files, workspace check, and workspace tests pass.
- The repository-wide strict Clippy gate remains blocked by pre-existing warnings in unrelated backend files; no unrelated cleanup was performed.
