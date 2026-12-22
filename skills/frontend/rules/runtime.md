# Frontend runtime and deployment

Each app owns `vite.config.ts`, `.env.production`, `Dockerfile`, `compose.yml` and `scripts/start-server.mjs`. Read the affected files before changing environment or serving behavior. The frontend workspace/root CLI and legacy Docker directories are not interchangeable build entrypoints.

## Configuration boundary

Both app configs load env from their app root and configure the `/apiv1` dev proxy. `src/shared/config/runtime-config.ts` resolves `VITE_STACKLOOM_BASE_URL`, `VITE_STACKLOOM_OSS_URL` and `VITE_STACKLOOM_SIGNATURE_KEY`; the name runtime-config does not make compiled browser values dynamically reloadable.

Browser-consumed `import.meta.env.VITE_*` values are build inputs. A value exposed through VITE is public, even if its name includes signature/key. Keep backend/private provider secrets out of frontend public config. Production server/proxy settings belong to the Node server environment and are a separate boundary.

Current app Dockerfiles build from repository-root context, copy app `.env.production` to `.env`, run the app-filtered build, copy `dist` and start through the app's server script. Do not add Next.js standalone/transpile settings or assume Compose runtime env rewrites browser bundles.

For an env/branding/proxy change, trace the actual caller -> app config/env -> Vite build -> Docker -> Compose/start-server chain and update only the required owners. Preserve Web/H5 differences and explicit host/proxy behavior. Do not execute builds, start services or deploy merely to edit docs.

From the repository root, `make docker-build-web` and `make docker-build-h5` build the respective images. The app Compose files reference images. Check the selected tag separately from local build output. Keep Node and pnpm pins in both Dockerfiles aligned with the [workspace](dependencies.md). The runner copies node_modules, dist, the server script and env file. Check runtime module resolution when externalizing a new dependency.

## Serving and SSR

The app servers import `dist/server/server.js` and serve `dist/client`. A configured `STACKLOOM_START_API_PROXY` forwards requests starting with `/apiv1/` and preserves the prefix. An absolute browser API URL can bypass that proxy. Inspect the actual request destination first. Neither the current Vite proxies nor these Node proxies strip `/apiv1`. The Axum groups mount without it. Check the upstream gateway mapping before pointing a proxy directly at the Rust listener. Keep HEAD metadata, decompressed body headers, binary bytes and SSE streaming correct.

From `frontend/`, `node --test scripts/production-api-proxy.test.mjs` exercises both proxy functions with local listeners and no app build. It extracts source from each server script. A refactor can affect extraction. H5 `test:production` imports built server output, so use a current H5 build for that check.

Inspect production handling for API forwarding, static assets, MIME/cache behavior, error handling and SSR fallback before changing it. Preserve per-request server state, safe return URLs and app-owned token stores. Do not serve protected responses through immutable asset caching or load browser globals unguarded during SSR.

Use existing Vite/runtime-config tests for config changes. Keep source, build, server and browser evidence separate.
