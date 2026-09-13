# Frontend runtime and deployment

Each app owns `vite.config.ts`, `.env.production`, `Dockerfile`, `compose.yml` and `scripts/start-server.mjs`. Read the affected files before changing environment or serving behavior. The frontend workspace/root CLI and legacy Docker directories are not interchangeable build entrypoints.

## Configuration boundary

Both app configs load env from their app root and configure the `/apiv1` dev proxy. `src/shared/config/runtime-config.ts` resolves `VITE_STACKLOOM_BASE_URL`, `VITE_STACKLOOM_OSS_URL` and `VITE_STACKLOOM_SIGNATURE_KEY`; the name runtime-config does not make compiled browser values dynamically reloadable.

Browser-consumed `import.meta.env.VITE_*` values are build inputs. A value exposed through VITE is public, even if its name includes signature/key. Keep backend/private provider secrets out of frontend public config. Production server/proxy settings belong to the Node server environment and are a separate boundary.

Current app Dockerfiles build from repository-root context, copy app `.env.production` to `.env`, run the app-filtered build, copy `dist` and start through the app's server script. Do not add Next.js standalone/transpile settings or assume Compose runtime env rewrites browser bundles.

For an env/branding/proxy change, trace the actual caller -> app config/env -> Vite build -> Docker -> Compose/start-server chain and update only the required owners. Preserve Web/H5 differences and explicit host/proxy behavior. Do not execute builds, start services or deploy merely to edit docs.

## Serving and SSR

Inspect production handling for API forwarding, static assets, MIME/cache behavior, error handling and SSR fallback before changing it. Preserve per-request server state, safe return URLs and app-owned token stores. Do not serve protected responses through immutable asset caching or load browser globals unguarded during SSR.

Use existing Vite/runtime-config tests for config changes. H5 also has `scripts/production-handler.test.mjs` via `test:production`; an affected build or real server check is needed only when the changed bundling/serving behavior warrants it. Keep source, build, server and browser evidence separate.
