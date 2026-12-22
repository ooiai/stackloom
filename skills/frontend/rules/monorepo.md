# Frontend workspace boundaries

## Owners

| Path under `frontend/` | Responsibility |
| --- | --- |
| `apps/web` | Web public, admin and member routes; Web providers and runtime policy |
| `apps/h5` | Independent mobile signin, account, inbox and shell |
| `packages/http` | HTTP client, refresh coordination, signing, encryption and SSE mechanics |
| `packages/auth` | Auth protocol, password helper, token-store contracts and Web/H5 profiles |
| `packages/i18n` | Message-loading, translation/provider and locale-cookie primitives |
| `packages/object-storage` | Object references, upload contracts and reusable upload mechanics |
| `packages/toolkit` | App-neutral utilities and hooks |
| `packages/ui` | Shared UI/reui/topui/tremor, styles and UI providers |
| `packages/eslint-config`, `packages/typescript-config` | Shared tooling configuration |

Package names use `@ooiai/stackloom-*`. There is no separate shared providers package here. Resolve imports in the consuming manifest and the owner's `exports` map.

- `@ooiai/stackloom-auth` resolves to contracts. Use subpaths such as `@ooiai/stackloom-auth/session-store` and `@ooiai/stackloom-auth/auth-api` for behavior. The app chooses the profile and injects the HTTP client.
- `@ooiai/stackloom-toolkit` exposes `/return-to`, `/debounce`, `/clipboard`, `/date`, `/text`, `/image` and `/persisted-state`. Keep destination allowlists and presentation decisions local. Check the storage codec before changing a persisted shape.
- Use the [object reference entrypoint](storage.md) for display and the [UI export map](../UI-SKILL.md) for presentation. Package-internal `#` aliases do not define application imports. For workspace upgrades follow [dependency checks](dependencies.md).

## Imports and extraction

Apps depend on packages; packages never depend on apps or their `@/` aliases. Never import Web from H5 or H5 from Web. Use declared package exports and workspace dependencies, not `frontend/packages/<name>/src` or undeclared deep imports. Inside an app, obey [layer/public API rules](architecture.md).

Share stable mechanics and contracts that have a real common use. Keep routes, redirects, message catalogs, environment adapters and feature policy with each app. Existing auth profile constants belong in the shared auth package; configured HTTP/token runtime instances remain app-owned. Inject callbacks/config when mechanics need app behavior.

A package change includes checking export paths, dependency/peer declarations, TypeScript and Vite resolution, and direct Web/H5 consumers. Do not expand a simple local helper into a package based on hypothetical reuse. Keep browser-only or heavy modules out of unrelated server/initial bundles.

Use `frontend/package.json` and lockfile for the frontend Node/pnpm versions; the root package is a separate scaffolding CLI. Run `pnpm check:boundaries` from `frontend/` to scan imports across both apps and packages with `frontend/scripts/check-app-boundaries.mjs`. `pnpm check:architecture` separately runs declared app architecture and package boundary tasks through Turbo. For a focused change use the owning package's declared script. Static checks do not verify bundled resolution or mounted providers.
