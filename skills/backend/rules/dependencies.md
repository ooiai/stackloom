# Rust dependencies and build boundaries

## Resolve the package that runs

Use `backend/` for Cargo commands. `Cargo.toml` sets edition 2024, resolver 2 and default member `bin/monolith`. A bare `cargo check` or root `make check` covers the default graph. For a changed library, name the actual package and include affected callers when its public contract changes.

- Read the workspace dependency, member `Cargo.toml` and `Cargo.lock` together. A workspace declaration alone does not activate a dependency. Check the consuming crate's features and the import path. Reuse existing `neocrates` re-exports where the surrounding code does. Avoid two incompatible versions of a shared type across a trait boundary.
- `[patch.crates-io]` resolves `../../neocrates` relative to `backend/Cargo.toml`. In the checked lock, `neocrates 0.1.55` is the registry package and `0.2.6` is under `[[patch.unused]]`. A sibling checkout can be required for manifest resolution while its code is absent from the build. Read the resolved source before changing auth, serde helpers, middleware or pool assumptions. Keep a version migration separate from an unrelated bug fix.
- Use `cargo metadata --no-deps --format-version 1` to locate members and targets. `cargo tree --locked -p api-http -i neocrates` shows reverse edges in the API graph. `cargo tree --locked -p infra-base -e features` identifies feature activation. Check the target platform for platform-specific dependencies. An offline cache miss does not prove a code defect.

## Choose by responsibility

| Need | Current integration and constraints |
| --- | --- |
| Axum 0.8, Serde, validator 0.20 | Follow `api-http` for extractors, `AppResult`, DTO validation and trace context. Keep business validation available to callers outside HTTP. See [handlers](handlers.md). |
| PostgreSQL and migrations | SQLx 0.8, Postgres + Tokio. Inspect `chrono`, `json` and `migrate` features in the member doing the work. Use [SQLx](sqlx.md) and [schema decisions](database-design.md). Diesel declarations coexist with the SQLx startup path. |
| Sessions and permissions | `common` registry, `api-http` middleware, `infra-auth` and Redis. Follow [auth](auth.md) across client identity, session namespace and role permissions. |
| Scheduling and delivery | `infra-base` uses Apalis 0.7, apalis-redis, croner, chrono and chrono-tz. `app` owns workers. See [concurrency](concurrency.md) for the acknowledgement and rescheduling boundary. |
| Provider requests | Reuse configured reqwest 0.13 clients. The workspace disables reqwest default features. Check the resolved TLS/JSON/form/stream features, timeout and error policy at the actual caller. |
| Metrics and host data | `infra-system` uses prometheus and sysinfo with selected features. Separate the application sampler, native agent and metrics listener. See [monitoring](monitoring.md). |

When changing dependencies, review the manifest and resolved lock diff, then use `cargo check --locked -p <package>` and the affected tests. Check the production binary or image when a linked native library, target or feature set changes. Do not enable every optional feature to make a local compile pass.

[Cargo dependency overrides](https://doc.rust-lang.org/cargo/reference/overriding-dependencies.html) · [Cargo feature inspection](https://doc.rust-lang.org/cargo/commands/cargo-tree.html)
