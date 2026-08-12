# H5 shared platform Task 1: workspace application boundaries

1. Preserve the existing dirty worktree and record the requested repository and
   runtime baseline. Capture the 8606/8607 PID, cwd, and command without
   stopping any process.
2. Inspect the existing Web architecture checker and workspace scripts to keep
   its app-local route and message rules intact while extracting only generic
   FSD/cross-application/package-boundary behavior.
3. Add the required temporary-fixture test cases first, run the focused test,
   and record its expected RED failure due to the missing workspace checker
   export.
4. Implement the parameterized workspace checker and make the existing Web
   `check:architecture` command delegate to it. Add the workspace script needed
   for the aggregate boundary validation.
5. Run the focused test and both specified architecture commands. Review the
   limited diff and write the requested task report including commands, results,
   self-review, and concerns.

## Completion

- RED recorded: the focused fixture test failed with `ERR_MODULE_NOT_FOUND`
  before the checker existed.
- GREEN recorded: focused fixture test, Web public architecture command, root
  architecture command, direct workspace boundary command, and the Web test
  suite all passed.
- Report written to
  `.superpowers/sdd/h5_shared_platform_implementation_plan/task-1-report.md`.

## Fix round 1

1. Add a runner-level temporary workspace fixture proving that both an app and a
   package are enumerated, and that package aliases and package-relative paths
   into `apps/*` are rejected.
2. Run the focused test and record the RED failure against the existing
   apps-only runner.
3. Extend only the workspace boundary checker to enumerate `apps/*` and
   `packages/*`, applying `package-app-import` to both package alias and
   package-relative application imports.
4. Re-run the four required GREEN commands, review the limited diff, and append
   the repair evidence to the original Task 1 report.

Fix round 1 complete: the runner-level fixture first failed because only
`apps/*` was enumerated; after the restricted checker repair, all four required
GREEN commands passed and the evidence was appended to the Task 1 report.

## Runtime baseline

`git status --short` before task-owned changes:

```text
 M docs/superpowers/specs/2026-08-11-h5-shared-platform-design.md
?? .agent/plan/h5_shared_platform_implementation_plan.md
```

`git diff --check` produced no output.

Listeners captured without stopping anything:

```text
6620 pid=203023 command=monolith
8606 pid=355890 cwd=/home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web
     command=node /home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web/node_modules/.bin/../../../../node_modules/.pnpm/vite@8.2.1_@types+node@25.6.0_esbuild@0.28.2_jiti@2.7.0/node_modules/vite/bin/vite.js dev
8607 pid=399590 cwd=/home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web
     command=node /home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web/node_modules/.bin/../../../../node_modules/.pnpm/vite@8.2.1_@types+node@25.6.0_esbuild@0.28.2_jiti@2.7.0/node_modules/vite/bin/vite.js dev
```

No process will be stopped by this task.
