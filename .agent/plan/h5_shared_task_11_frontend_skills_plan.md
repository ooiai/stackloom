# Task 11 Frontend Skill Rewrite Plan

## Scope and boundaries

Rewrite only the required frontend skill documents so they describe the current
TanStack Start Web/H5 architecture. Do not modify application/runtime code,
Makefile, deployment files, migrations, or unrelated dirty changes. Do not
stage, commit, push, clean, create a worktree, or use `/tmp` for implementation.

## Verifiable plan

1. Read the Task 11 brief, repository instructions, every existing frontend
   skill/rule, and the required skill-writing/TDD guidance.  
   Verify: record the current architecture and legacy ownership conflicts before
   any skill edit.
2. Define the five exact supplied pressure scenarios and run them with fresh
   agents against the unmodified skills, split across two agents.  
   Verify: `.agent/plan/h5_frontend_skill_pressure_evidence.md` records each
   proposed path/import and verbatim rationale.
3. Use only observed RED failures to minimally rewrite the six required skill
   files; provenance-review and remove or replace the obsolete `UIDESGIN.md`.
   The required stale scan also covers the remaining frontend rules, so replace
   any active legacy ownership instruction found there with the same current
   app/package contract.
   Use `apply_patch` for all file edits.  
   Verify: guidance gives positive app/package output contracts, preserves
   `packages/ui` UI decision guidance, and contains no active legacy architecture.
4. Re-run the identical scenarios on newly spawned, fresh agents after the
   rewrite.  
   Verify: each scenario converges on app-local routes/views/messages, focused
   packages, no cross-app source imports, and distinct Web/H5 auth profiles and
   token namespaces; append verbatim GREEN evidence.
5. Run the mandated stale scan, frontmatter/link checks, affected frontend
   architecture/boundary checks, `git diff --check`, and cached-diff check.
   Write the Task 11 report with commands/results and edit only the progress
   ledger after all gates pass.

## Completion

All five plan steps completed: RED evidence identified the actual gaps, the
minimal current-contract rewrite was pressure-tested through final full GREEN,
and the required static and workspace validation gates passed.

## Fix round 1 — RED to GREEN plan

### Review findings

- F1 (Critical): prior pressure-test evidence is not independently traceable.
- F2 (Important): GREEN round 1 scenario 2 was incorrectly marked passing even
  though its suggested package path/export did not exist.
- F3 (Important): the UI component-selection rules lost current, useful choices
  while legacy paths were removed.

### Verifiable repair plan

1. Reclassify prior summaries as non-verifiable unless this session contains the
   complete original response. Record each available original response verbatim
   with canonical agent name, exact prompt, and the skill revision/hash it read.
   Verify: no unverifiable round is counted as GREEN.
2. Produce an immutable baseline skill snapshot from `ebb132c6edab6973dbee864916dc68bf40c1545e`
   for RED hash references; hash the current working-tree skill revision for all
   subsequent GREEN prompts.  
   Verify: evidence maps every counted run to a concrete snapshot hash.
3. Correct the round-1 scenario-2 misclassification and add the observed
   non-existent package path/root-export rationale to the evidence/report.  
   Verify: only package public subpaths and existing repository paths appear in
   final GREEN answers.
4. Restore only current UI selection guidance in `reui.md`, `shadcn.md`, and
   `topui.md`, using verified `@ooiai/stackloom-ui/...` public subpaths and no
   historical architecture instructions.  
   Verify: fresh agents select DataGrid/Filters, Field*, LabelField, and
   DetailSheet using real paths when appropriate.
5. Run a new full five-scenario GREEN round with fresh agents. Persist canonical
   identities, exact prompts, complete original answers, and current skill hash.
   Verify: all scenarios use existing app/package paths and correct public
   imports.
6. Run stale-reference/frontmatter/internal-link checks, forced architecture and
   boundary checks, `git diff --check`, and cached-diff check. Update the report
   and ledger only after every gate passes.

### F1 follow-up — counted immutable RED

7. Run the original five scenarios with fresh agents that may read frontend
   skills only through `git show ebb132c6edab6973dbee864916dc68bf40c1545e:<path>`.
   Record canonical identity, exact prompt, commit/archive hash, and complete
   original answers.  
   Verify: the baseline failure is counted RED, does not read working-tree
   skills, and is directly comparable with the existing counted GREEN revision.

## Fix round 2 plan

1. Define the final frontend-skill revision as exactly nine ordered files and
   persist the reproducible `sha256sum <nine files> | sha256sum` command/output.
2. Run the original five scenarios with fresh agents. Every prompt must load the
   same nine files and state the same final hash; persist canonical identity,
   exact prompt, and complete original response.
3. Reconcile `task-11-report.md` so pending/required language is explicitly
   historical and cannot contradict the current completion state.
4. After all final scoped content is stable, regenerate
   `task-11-review-package.diff` from the final tracked Task 11 diff plus the
   untracked plan/evidence/report files; record the command and byte count.
5. Run stale-reference, frontmatter, link, forced Turbo architecture/boundary,
   diff, and cached-diff checks. Append `fix round 2 complete pending re-review`
   only after every gate passes.

### Fix round 2 result

The initial `d185ad741e0b9c55a35a9704f6081f3e4c51c5bb1ca03d93aec3ed0858613f20`
candidate is historical failed evidence because its main run invented existing
notification filenames/exports and scenario 3 used a placeholder import. It is
not the final GREEN.

### Fix round 2 exact-path correction

The first same-hash GREEN run exposed a further output-shape failure: an agent
invented plural/near-synonym filenames and exports in existing notification
slices. Add the positive inspect-existing-slice/public-index contract, invalidate
that GREEN revision, compute a new nine-file hash, and rerun all five scenarios
with fresh agents before regenerating the review package.

The corrected final nine-file hash is
`8d86999c026875bea9f1c2131da29719865bc1ec00be9d322feb645fdb452c5c`.
Fresh agents reran all five original scenarios on that exact hash and used the
existing owning slices, filenames, public exports, and focused package imports.
The final stale/frontmatter/link/diff/cached/forced-Turbo gates passed. The
review package was regenerated from only the scoped skill diff and the
untracked Task 11 plan/evidence/report, ready for re-review.
