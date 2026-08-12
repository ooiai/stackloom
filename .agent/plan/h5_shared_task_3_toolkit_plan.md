# H5 Shared Platform Task 3 — Toolkit extraction

## Scope and invariants

- Create only `@ooiai/stackloom-toolkit` and Web compatibility facades.
- Preserve the exact Web date, text, hook, and persisted-state behavior.
- Preserve persisted-state storage keys and AES payload format; prove distinct raw keys do not collide.
- Do not create an H5 consumer or move image or permission helpers.
- Preserve existing dirty worktree changes, including Tasks 1–2 artifacts; do not stage or commit.

## Plan

1. Add literal Node behavior tests for current date formatting, name abbreviation, and persisted-state key isolation.  
   Verify: focused toolkit test command fails because the package exports do not exist (RED).
2. Create the focused workspace package with explicit subpath exports and move the current implementations verbatim.  
   Verify: toolkit tests pass (GREEN) and `pnpm --filter @ooiai/stackloom-toolkit typecheck` succeeds.
3. Replace the matching Web shared-lib modules with re-export facades and add the Web workspace dependency.  
   Verify: Web tests and typecheck succeed without changing existing import paths.
4. Update the real lockfile, inspect the scoped diff, and write the required Task 3 report with RED/GREEN evidence, self-review, and concerns.  
   Verify: no H5, image, permission, staging, or commit changes appear in the Task 3 diff.

## Fix round 1

1. Replace the self-generated persisted-state legacy fixture with fixed, pre-migration Web-format plaintext-derived MD5 storage-key and AES ciphertext constants; add direct `usePersistedState(...).expire()` assertions for `expire: 0`, an unexpired non-zero value, and its expiry boundary.  
   Verify: introduce a deliberately invalid fixed ciphertext and observe the focused toolkit test fail without changing production code (RED).
2. Restore the independently generated fixed ciphertext and run the required toolkit and Web test/typecheck commands.  
   Verify: all four commands pass (GREEN), with no production implementation change unless a behavior defect is exposed.
3. Append the RED/GREEN result and fixed-vector provenance to the Task 3 report.  
   Verify: report distinguishes the static fixture from any runtime cipher helper.
