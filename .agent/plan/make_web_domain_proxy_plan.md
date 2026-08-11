# `make web` domain access investigation plan

## Objective

Restore the expected development flow where `make web` serves the TanStack Start frontend through `http://stackloomdev.ooiai.com/`, without changing unrelated application behavior or committing changes.

## Phase 1: reproduce and trace the request path

1. Inspect the current `Makefile`, frontend workspace scripts, Vite dev-server host/port, and the supplied OpenResty vhost.
2. Confirm which processes are listening on the frontend/backend ports and which ports the vhost proxies to.
3. Run `make -n web` to capture the exact command, then reproduce the domain request with `curl` and a local direct request.
4. Compare the domain response with the frontend direct response and record the first failing boundary.

## Phase 2: identify the minimal root-cause fix

1. If the Makefile command and OpenResty target disagree, choose the smallest single-source-of-truth change.
2. Do not modify TLS, DNS, or unrelated frontend routes unless evidence shows that boundary is the cause.
3. Preserve the existing backend proxy and API path behavior.

## Root-cause evidence

- `make web` expands to the workspace `turbo run dev --filter=@ooiai/stackloom-web`; the app script defaults Vite to port `8607`.
- The supplied OpenResty vhost proxies `stackloomdev_frontend` to `host.docker.internal:8606`.
- With only the existing `8607` listener, `http://stackloomdev.ooiai.com/` and `/signin` return OpenResty `502 Bad Gateway`; direct `http://127.0.0.1:8607/` returns `200`.
- Starting the frontend directly on `8606` makes the OpenResty request reach Vite, but Vite returns `403` because `stackloomdev.ooiai.com` is not in `server.allowedHosts`.
- Therefore two linked configuration mismatches must be corrected: the Makefile must launch the web package on `8606`, and Vite must explicitly allow the development hostname. The backend `/apiv1/ping` path already returns `200` through OpenResty and is not part of the fix.

## Phase 3: implement and validate

1. Apply only the root-cause change in the real repository/configuration that is in scope.
2. Validate the exact `make web` command, the direct frontend listener, and `http://stackloomdev.ooiai.com/` through OpenResty.
3. Validate `/signin` and `/apiv1/ping` as direct regression checks.
4. Run `git diff --check` and report changed files, evidence, and any remaining external boundary (for example HTTPS/TLS).

## Execution evidence (2026-08-11)

- Updated `Makefile:web` to run `@ooiai/stackloom-web` directly with `PORT=8606`, matching the supplied OpenResty frontend upstream.
- Added `server.allowedHosts: ["stackloomdev.ooiai.com"]` to `frontend/apps/web/vite.config.ts` so the proxied Host header is accepted by Vite.
- Updated the English README local development URL to `http://localhost:8606`.
- Exact `make web` command started Vite on `0.0.0.0:8606`.
- Direct `http://127.0.0.1:8606/`, domain `/`, domain `/signin`, and domain `/apiv1/ping` returned HTTP 200.
- Chromium baseline against `http://stackloomdev.ooiai.com` passed both tests: public shell and authenticated member/admin flow (`2 passed`).
- `pnpm --dir frontend typecheck` and `git diff --check` passed.
- The running `make web` process remains active for the user on port 8606; no commit was created.
- Follow-up alignment changed `frontend/apps/web/vite.config.ts`, both web dev scripts, and the web README fallback/default from `8607` to `8606`; the domain still returns HTTP 200 and frontend typecheck remains passing.

## Follow-up consistency correction

- The first fix used `PORT=8606` in Makefile, which overrode but did not change the web package/Vite fallback `8607`. Align the web package dev scripts and Vite fallback to `8606` so direct `pnpm dev` and `make web` use the same port contract.

## Stop conditions

- Do not claim domain acceptance if the request was only tested against a direct port.
- Do not change OpenResty outside the supplied vhost without explicit scope.
- Do not commit or push.
