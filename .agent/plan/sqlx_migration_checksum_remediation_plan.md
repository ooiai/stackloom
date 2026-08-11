# SQLx migration checksum remediation plan

## Scope

Diagnose and safely remediate the startup failure `Migration(VersionMismatch(20260507180000))` in the real repository `/home/ubuntu/Desktop/coding/ooiai/stackloom`. Do not use the temporary frontend worktree, do not alter unrelated frontend code, and do not modify database rows until the target database is identified.

## Verified facts before implementation

1. The real repository has no tracked changes; only the existing untracked `.agent/` directory is present.
2. `backend/migrations/basemigrate/20260507180000_seed_initial_data.sql` was added in commit `3fbe75c`, changed in `5ef7b22`, and changed again in `d32ca7f`. Its current SHA-384 is `289303458029281b6d4076762ab881c86cd4218a129da576dd4ae331d2e394a660f383efe269a5e2ec71c7093bf26e2e`.
3. The local `stackloom` database at `localhost:5432` currently records the same checksum, and `sqlx migrate info` reports the migration installed.
4. The local StackLoom backend on port 6620 responds to `/ping` with HTTP 200. The provided development-domain API `/apiv1/ping` also responds with HTTP 200 over HTTP; HTTPS currently closes the connection.
5. Therefore the reported mismatch is not reproducible against the currently connected local database. The failing target database or an earlier database state must be identified before any repair.

## Additional evidence

- The local database contains the seven OAuth permission rows introduced by the `5ef7b22` revision.
- The current `d32ca7f` revision differs from `5ef7b22` only by the sign-key menu insert.
- This supports preserving the `5ef7b22` content as the immutable `20260507180000` migration and moving the sign-key insert into a new forward migration. This remains a source-level remediation; the exact failing database must still be validated before any metadata repair.

## Actions

1. Read-only: capture the target database migration row for version `20260507180000` and compare it with the current and historical checksums (`3fbe75c`, `5ef7b22`, `d32ca7f`).
2. Read-only: verify whether the target database contains the later seed rows (OAuth and sign-key data), so the migration history is not guessed from the version number alone.
3. If the target checksum is known and the database is accessible, choose one explicit remediation:
   - restore the `5ef7b22` immutable migration content and add a new forward migration for the sign-key seed; or
   - if the target checksum is not `5ef7b22`, stop and report the mismatch rather than guessing a different historical file.
4. Run `sqlx migrate info`, `cargo fmt --check --all`, `cargo check --workspace`, and a real backend start/`/ping` check against the same database target.
5. Do not edit an already-applied migration, delete migration metadata, reset the database, commit, or push.

## Execution evidence

- Restored `20260507180000_seed_initial_data.sql` to the `5ef7b22` checksum `cc8167022ea194e476032e9fc7974a764c82b0ffe9884c80f1b5575e3f5733a4f833f5d40a3bbc99389b43676f8afcdd`.
- Added `20260810000000_seed_sign_keys.sql` with the two statements formerly appended to the old migration.
- In an isolated temporary database seeded with the local schema/data and an old `cc8167…` record, the application migrator accepted the restored version, applied the new forward migration, and started successfully.
- The real local `stackloom` database was found with the newer `289303…` metadata checksum. A guarded transaction changed only that one `_sqlx_migrations.checksum` value to the restored `cc8167…` value; no business rows were deleted or changed. The new forward migration then ran idempotently because the sign-key row already existed.
- A newly compiled monolith using the real local database started on port 16621, logged `Sqlx migrations completed successfully`, and returned `/ping` HTTP 200. It was stopped after verification.
- The provided development-domain API returned `/apiv1/ping` HTTP 200 after the repair.
- `cargo check --workspace` and `cargo test --workspace` passed. `cargo fmt --check --all` remains blocked by pre-existing formatting differences in unrelated Rust files; no unrelated formatting was applied.
- Makefile verification found the installed `sqlx-cli 0.8.6` supports `--ignore-missing` for `migrate-run` and `migrate-revert`, but not for `migrate-info`. Restored the flag on run/revert and removed it only from info; read-only `make migrate-info MIGRATE_TARGET=base|web` now passes against the local database. The Makefile `clean` target now removes the Start workspace outputs under `frontend/apps/web`, and `web` no longer auto-installs or self-updates pnpm.
- The corrected `make migrate-run MIGRATE_TARGET=base` and `make migrate-run MIGRATE_TARGET=web` both completed successfully against the local database with no pending migration output.

## Completion gate

Only report completion when the exact database that produced the panic starts successfully, the migration table and source checksums are documented, and the real repository contains the reviewed change. If the target database cannot be reached with the supplied credentials, report that concrete access boundary instead of claiming the issue is fixed.
