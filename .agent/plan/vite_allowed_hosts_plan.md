# Vite allowed hosts fix

The repository .codex path is an existing regular file, so use the existing .agent/plan directory without replacing it.

Root cause: both apps configure comma-separated STACKLOOM_DEV_ALLOWED_HOST values, but Vite receives one combined string inside an array.

1. Extend each existing Vite configuration test to cover comma-separated hosts, whitespace, blank entries, and existing single-host overrides. Run focused tests before the fix to reproduce failure.
2. In each app-owned vite.config.ts, split the existing environment value on commas, trim entries, and remove empty entries. Keep host validation enabled and preserve ports, proxy targets, plugins, and environment loading. No shared package or hardcoded deployment domain.
3. Run focused Web/H5 configuration tests and frontend architecture, messages, routes, and typecheck checks. Review diff and stage only task files; do not commit. Report unrelated failures and distinguish local verification from remote deployment.

## Verification

- Before fix: Web configuration tests reproduced four failures (combined hosts and blank entries).
- After fix: Web 6/6 and H5 7/7 configuration tests passed.
- Workspace architecture, messages, routes, and typecheck passed; runner reported Node v26.0.0 versus declared 24.14.0.
- git diff --check passed. Remote domain/browser acceptance not run.
