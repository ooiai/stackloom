# Frontend dependency decisions

## Resolve before choosing an API

Use `frontend/` for pnpm. Read `frontend/package.json` (`engines` and `packageManager`), `frontend/.node-version`, the importing package's manifest, `frontend/pnpm-workspace.yaml` and that importer's resolved entries in `frontend/pnpm-lock.yaml`. The current tools are Node 26.15.0 and pnpm 12.29.0. Use those files as the authority when they change. A caret range, registry tag and installed version can differ.

This pnpm lockfile has two YAML documents. The first records the package manager. Locate the document whose `importers` contains `apps/web` and `apps/h5` for the workspace. When scripting use a multi-document parser. Compare each importer's `specifier` with its manifest and its `version` with the intended resolution, including peer context. Do not hand-edit either document.

The checked lock resolves both apps to React 19.3.1, Start 1.170.1 and Router 1.171.0. Web and UI share Table 9.3.1, Base UI 1.9.0 and Day Picker 10.0.2. UI declares shadcn 4.24.1 for development. The repository's [protected installation command](shadcn.md) uses `@latest`, so preview its output independently.

- Use `pnpm --filter @ooiai/stackloom-web list --depth 0` or the matching H5/package filter to inspect direct resolution. Use `pnpm --filter @ooiai/stackloom-ui why @tanstack/react-table` for a transitive/peer conflict. The root Makefile's `add` target selects Web by default. Declare each import in its actual consumer. Internal packages use `workspace:*` and declared subpath exports.
- For an upgrade compare registry metadata with engines, peers and migration notes. Keep compatible release groups together, review all affected importers and regenerate the lock with pnpm. Preserve reviewed `allowBuilds` and release-age policy. Verify a changed lock with `pnpm install --frozen-lockfile --strict-peer-dependencies`. Do not broaden exceptions to clear a warning.
- React and React DOM share a version in the apps. Libraries use compatible peers and development dependencies. A new provider/hook failure can be a duplicate React or a mismatched context instance. Check dependency resolution and provider placement before rewriting state.

## Checked API families

| Family | Use and compatibility |
| --- | --- |
| React 19, Start/Router 1, Vite 8 | Both apps own their Vite plugins and `getRouter`. Check Start's Router dependency and the plugin's peer range. Their patch numbers can differ. The root generator supports isolated route checks. See [routing](routing.md). |
| Query 5, Form 1, Zod 4 | Query manages server data in both apps. Web CRUD uses Form and Zod. Both signin flows have controlled values. Use the existing controller and [validation pattern](shadcn.md). An installed state library alone is no reason to create another store. |
| Table 9, React Virtual 3, Base UI 1, Day Picker 10 | Use the installed [ReUI feature bundle](reui.md), [Base UI composition](shadcn.md) and the calendar's actual props. DnD, virtualization and date library types must match the installed registry source. |
| Tailwind 4, Lucide, Recharts, Tremor | Check [UI ownership](../UI-SKILL.md), shared tokens and icon module costs. Keep chart libraries with their consumers. |
| Axios 1, pako 3, crypto-js | Shared transport handles decryption and refresh. pako ships types and uses `toText: true` for text. Preserve existing wire and storage compatibility. See [transport](stores.md). |
| AWS SDK v3 | Keep `@aws-sdk/client-s3` and `@aws-sdk/lib-storage` compatible. Use the [shared uploader](storage.md) for file transfer and the lighter object-ref entrypoint for display. |
| TypeScript 7, ESLint 10 | `packages/eslint-config` has its own TS 6 parser dependency for typescript-eslint 8.75. The React plugin uses `@eslint/compat` plus a narrow peer override in the workspace YAML. Re-evaluate them together on upgrade. Preserve the app tsconfig paths and Vite resolution. |
| Tests and formatting | Node tests use native type stripping and explicit file lists in several packages. Follow their import extensions and include a new case in the actual script when needed. UI and H5 component tests use Vitest 5 and jsdom 31. Browser tests use Playwright's Chrome channel. Use the app's Prettier plugin and `frontend/.prettierrc` on owned files only. |

## App-specific dependencies

Follow the import graph before sharing a Web-only package. Both applications use Query, Start, Router and Zod. H5 has no direct dependency on Table, Form or Web's captcha widget. A dependency of `packages/ui` does not grant the app a direct import.

- `frontend/apps/web/src/shared/api/http/device-fingerprint.ts` loads FingerprintJS asynchronously and returns cached data or an empty value on a cold call. Check the configured client callback before assuming the first request has a fingerprint. Do not use the value to authorize a user.
- `frontend/apps/web/src/features/tenant-management/lib/generate-tenant-code.ts` uses `pinyin-pro`. Preserve caller-specific casing, length and suffix choices. Check persistence uniqueness independently.
- `frontend/apps/web/src/features/account-management/ui/account-settings-dialog.tsx` uses `react-image-crop` and the [uploader](storage.md). `frontend/apps/web/src/features/storage-browser/ui/storage-image-zoom.tsx` imports `react-medium-image-zoom` and its CSS. Check crop coordinates, emitted file and saved key independently of preview behavior.
- `frontend/apps/web/src/features/pricing/ui/pricing-plan-card.tsx` uses `@number-flow/react` for presentation. Keep the numeric value, pricing period and localized display distinct. A chart or animation library should not own business calculations.

## Choosing checks

For an isolated change use the package script that exercises it. For shared upgrades, check both apps' affected builds and tests. `pnpm typecheck` and `pnpm test` use Turbo and run only declared tasks. `pnpm check:boundaries` is a workspace check separate from `pnpm check:architecture`. The root `test:e2e` selects Web. Use `test:e2e:h5` for mobile. Confirm which tests actually ran, including skipped live cases and proxy tests outside package scripts.

Shared UI lint has previously reported errors in upstream ReUI grid files. Recheck current results and report remaining failures with scope. Preserve the [protected source policy](shadcn.md) and existing lint rules. A failing baseline is neither a pass nor authority to suppress rules.

[ESLint compatibility utilities](https://www.npmjs.com/package/@eslint/compat) · [TanStack v9 migration](https://tanstack.com/table/latest/docs/framework/react/guide/migrating)
