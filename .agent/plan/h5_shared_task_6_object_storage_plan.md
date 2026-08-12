# Task 6: Shared Object Storage Extraction Plan

## Goal

Extract the existing Web object-storage transport, object-reference, checksum, and S3 upload behavior into a dependency-neutral `@ooiai/stackloom-object-storage` package while preserving every existing Web import path, public export, call signature, and observable UI behavior.

## Assumptions and boundaries

- The current Web implementation is the behavioral source of truth; this task is an extraction, not a redesign.
- `PUBLIC_OSS_URL` remains Web application configuration. The shared package receives an explicit base URL; Web compatibility facades retain the old default.
- Backend API calls use an injected `HttpClient`; the package does not import Web auth, router, i18n, UI, toast, `@/`, or app configuration.
- AWS SDK dependencies move from `apps/web` to the package. Web consumes the SDK only transitively through its compatibility facade.
- Existing errors, console diagnostics, progress percentage calculation, checksum and unique-key formats, default content type, bucket/key selection, part-size behavior, and existence semantics are preserved unless a failing characterization proves otherwise.
- No unrelated cleanup, staging, commit, worktree, backend change, or H5 application work is in scope.

## Verifiable steps

- [x] 1. Inventory current public exports and all Web consumers; record the behavior contract in tests and the task report.
  - Verify: `rg` finds every object-storage import and each old exported symbol is accounted for.
- [x] 2. Create the package skeleton and write tests before production implementation.
  - Object-reference tests cover empty/null/path/absolute URL/base-URL normalization, validation limits, endpoint normalization, credential DTO mapping, force-path-style inference, URL construction, and upload orchestration.
  - API tests verify the exact four backend paths, request payload pass-through, and response mapping through an injected non-Axios `HttpClient` fake.
  - Uploader tests verify checksum/unique keys, bucket, key, body, content type, part size, progress, result metadata, missing bucket, existence true/false, and error propagation using injected AWS-facing factories rather than asserting against the implementation's own helper output.
  - Verify RED: package test/typecheck fails because required production modules/exports do not yet exist.
- [x] 3. Implement the minimum dependency-neutral package.
  - Add `contracts.ts`, `api.ts`, `object-ref.ts`, `file-checksum.ts`, `uploader.ts`, and explicit `index.ts` exports.
  - Use `HttpClient` injection for backend requests and narrow AWS client/uploader factory seams for deterministic tests.
  - Verify: package tests pass and package source has no forbidden app dependencies.
- [x] 4. Replace Web internals with thin compatibility facades.
  - Keep `file-checksum.ts`, `object-ref.ts`, `object-storage.api.ts`, `object-storage.contracts.ts`, and `use-object-storage.ts` old import paths/exports.
  - Configure the package API with the existing Web HTTP client; inject `PUBLIC_OSS_URL` only in Web object-reference wrappers.
  - Move `@aws-sdk/client-s3` and `@aws-sdk/lib-storage` from Web dependencies to the package and update the lockfile.
  - Verify: all existing callers typecheck without business/UI edits and architecture checks reject no new boundary violations.
- [x] 5. Run focused and aggregate validation and record exact evidence.
  - Package: tests, typecheck, lint.
  - Affected dependencies/apps: auth/http/Web typecheck; Web tests, lint, build.
  - Workspace: app boundaries, architecture, package purity search, `git diff --check`.
  - If aggregate pnpm is blocked by registry/network signature resolution, use installed local binaries and record the limitation precisely.
- [x] 6. Write the task report, update Task 6 checkboxes in the master plan, and update the SDD progress ledger.
  - Verify: report lists RED/GREEN commands, changed files, consumer compatibility, and any remaining concerns; no files are staged or committed.

## Success criteria

1. `@ooiai/stackloom-object-storage` owns the shared DTOs, API factory, object-reference functions, checksum, and S3 uploader and depends only on `@ooiai/stackloom-http`, AWS SDK, and checksum/runtime tooling required by those functions.
2. Web application source outside its object-storage compatibility directory requires no behavioral or import-path changes.
3. Tests independently assert backend endpoint mapping and AWS command/upload inputs, including progress and failure semantics.
4. All focused gates pass; any unrelated aggregate baseline failure is reported rather than hidden.
5. The working tree remains uncommitted and preserves all unrelated existing changes.

## Fix round 1: unique-key compatibility

### Finding

The extracted unique-key expression calls the outer timestamp before creating the ID. The pre-extraction Web implementation created the ID first and called the outer timestamp afterward. Its no-`crypto.randomUUID` fallback also called the clock and `Math.random` while creating the ID, producing this exact order:

- UUID available: `randomUUID` → outer `now`.
- UUID unavailable: inner `now` → `random` → outer `now`.

### Repair plan

- [x] 1. Add S3-input characterization tests for the exact legacy unique-key format and call order.
  - Cover empty folder (leading `/` remains), ordinary and uppercase extension normalization, multi-extension final-suffix selection, extensionless names, and trailing-dot names.
  - Cover both UUID-available and UUID-unavailable branches through injected clock/random seams while asserting the captured S3 `Key`, not an implementation helper.
  - Verify RED: current implementation produces the wrong timestamp/UUID order and lacks an injectable fallback random source.
- [x] 2. Make the smallest uploader-only compatibility repair.
  - Create the ID before reading the outer timestamp.
  - Preserve UUID preference; when unavailable, build the ID from an injected/current timestamp and injected/`Math.random` value.
  - Do not change checksum keys or any Web facade/API behavior.
- [x] 3. Run GREEN and regression gates.
  - Package behavior tests, typecheck, and lint.
  - Web typecheck, tests, lint, and production build.
  - Architecture, workspace boundary, package purity, and `git diff --check`.
- [x] 4. Append RED/GREEN evidence to the Task 6 report and mark fix round 1 as zero open in the progress ledger.

### Fix-round success criteria

1. Captured upload keys match the pre-extraction implementation for both UUID branches and all requested folder/extension edges.
2. Dependency call order is proven independently by an event trace.
3. Checksum-key tests remain green and production code changes only the unique-key dependency seam/order.
