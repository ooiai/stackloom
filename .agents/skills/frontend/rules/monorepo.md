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

Package names use `@ooiai/stackloom-*`. There is no separate shared providers package here. Read each `package.json` for dependencies and supported exports; do not copy Lanningcloud's package graph.

## Imports and extraction

Apps depend on packages; packages never depend on apps or their `@/` aliases. Never import Web from H5 or H5 from Web. Use declared package exports and workspace dependencies, not `frontend/packages/<name>/src` or undeclared deep imports. Inside an app, obey [layer/public API rules](architecture.md).

Share stable mechanics and contracts that have a real common use. Keep routes, redirects, message catalogs, environment adapters and feature policy with each app. Existing auth profile constants belong in the shared auth package; configured HTTP/token runtime instances remain app-owned. Inject callbacks/config when mechanics need app behavior.

A package change includes checking export paths, dependency/peer declarations, TypeScript and Vite resolution, and direct Web/H5 consumers. Do not expand a simple local helper into a package based on hypothetical reuse. Keep browser-only or heavy modules out of unrelated server/initial bundles.

Use `frontend/package.json` and lockfile for the frontend Node/pnpm versions; the root package is a separate scaffolding CLI. Run `pnpm check:boundaries` from `frontend` for relevant import changes and package-local boundary checks where defined. Static import checks are not complete bundling/runtime proof; select additional checks only for concrete risk.
