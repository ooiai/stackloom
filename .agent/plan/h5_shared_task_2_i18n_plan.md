# H5 shared platform Task 2: shared i18n runtime

## Scope and assumptions

- Extract only the i18n runtime into `@ooiai/stackloom-i18n`; Web remains the owner of its JSON catalog loaders and its existing `@/shared/i18n/*` imports remain valid through facades.
- The package must not import Web aliases, messages, routes, or toast code.
- Existing unrelated worktree changes, including Task 1 changes, are out of scope.

## Plan

1. Add the package test that exercises app-supplied module loading and literal interpolation.  
   Verify: run `pnpm --filter @ooiai/stackloom-i18n test` and capture the expected RED failure before package implementation exists.
2. Create the minimum package manifests/configuration and runtime modules for locale resolution, message lookup/loading, React provider/hooks, and cookie helpers.  
   Verify: the package imports no Web JSON modules or `@/` alias and its test passes.
3. Replace Web runtime implementations with compatibility facades while retaining the Web-owned JSON loader map.  
   Verify: existing Web import paths compile and `check:messages` continues to inspect app-local JSON files.
4. Run the required package and Web checks, then write the Task 2 report with exact outcomes and any blockers.  
   Verify: package test/typecheck and Web message/type checks complete successfully, or their concrete failure is recorded.

## Fix round 1

1. Add focused package tests for application-supplied cookie policy serialization and malformed percent-encoded cookie input.  
   Verify: the package test fails before the cookie API is changed.
2. Require a typed cookie policy from callers and make cookie decoding fail closed to `undefined`.  
   Verify: the focused package tests pass without package imports of application code.
3. Make the Web facade explicitly supply its existing cookie policy and rerun the required package/Web checks.  
   Verify: package test/typecheck, Web message check, and Web typecheck all pass; append the evidence to the Task 2 report.
