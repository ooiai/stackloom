# Meridian configuration for StackLoom

Start with the behavior the user wants. Paths are relative to the StackLoom root unless qualified. For Rust changes also follow [backend](../SKILL.md).

## Interpret the request

| Example request | Decision and action |
| --- | --- |
| Connect this instance to Meridian | Identify the current source and binding first. Follow [startup](#binding-and-startup). |
| Add an optional server announcement that updates without restarting | Trace the display or response that consumes it. Add the [application field](#application-fields), live reader and compatibility test. Specify the matching cluster definition. |
| Set the database pool size to 20 | Resolve the pool used by that workload. The main SQLx pool uses `base-database.max_size` at startup. `pg-database` remains a required compatibility section. Check the target and plan a restart. |
| Clear the email subject prefix | Change `messaging.subject_prefix` to null. The current build requires the key. Verify the next email and preserve in-flight sends. |
| Rename a parameter, change its type or remove it | Identify existing readers, fallback behavior and rollback builds. Use [migration order](#migration-order). |
| The new value was published but nothing changed | Check active release, instance identity, applied version, overrides and the actual read site. See [verification](#verification). |

State the resolved business name, Rust and Serde paths, Meridian group and key, and when the change takes effect. A business label is enough to start. Search declarations, defaults, tests and callers before asking for details. If "delete" could mean clearing a value or dropping its definition, explain the concrete consequences and resolve that ambiguity before deleting.

Keep application support, a cluster definition, a deployed value and a local override separate. A request for one does not authorize the others. For code-only work, give the exact remaining cluster steps without requesting credentials. For live work, use the authorized target and scope. Keep secrets, connection strings, private profiles, full snapshots and import bundles out of chat, logs, Git and frontend code.

## Binding and startup

1. Inspect `backend/bin/monolith/src/main.rs` and its sibling `meridian/mod.rs`. The existing `application!(EnvConfig, EnvConfig::validate)` handles import, upgrade and runtime decoding. Reuse it and the existing watcher.
2. Check the process working directory and `Profile::discover`. Explicit `STACKLOOM_CONFIG_SOURCE=file` uses the neocrates file loader. Explicit `meridian` also needs `STACKLOOM_CLIENT_BOOTSTRAP` pointing to a profile. With neither variable set, the SDK checks the parent directories of `.meridian/local-1.json` relative to the working directory and `/run/meridian/profile.json`. If neither exists, the loader uses file mode. If both exist, select a profile explicitly. An incomplete binding or failed cold start exits without falling back.
3. For first local binding only, follow `backend/MERIDIAN.md` and `backend/scripts/meridian_bind.py`. Root `make meridian-bind` writes to the local center and issues an identity. Verify authorization, no existing binding, debug YAML in `backend/config.yml`, loopback DB, Redis and Apalis, safe downstream services and the local-test center first. Check machine read-back before switching. Reuse existing bindings. Give a new replica its own profile or enrollment state and unique identity. See the runbook for mounts and rotation.
4. For an authorized start, verify listener ownership, instance identity and actual data targets before `cargo run --locked -p monolith` in `backend/`. Startup runs migrations and workers. The `meridian-import` command creates a private local bundle. `meridian-upgrade` prepares a v1-to-v2 upgrade bundle from a legacy release. For an existing v2 cluster follow [existing clusters](#existing-clusters). Neither publishes it. Do not repeat initial binding to edit an existing cluster.

## Application fields

Follow `backend/crates/common/src/config/env_config.rs` from `EnvConfig` to the owning struct. Check nearby `database.rs`, `auth_client.rs`, `cluster_monitor.rs` or `observability.rs` as applicable. Search the Rust name, external name and group across `backend/crates` and `backend/bin`. Include struct literals, conversions, validation, overrides and actual consumers. Keep domain types independent of runtime config.

| Rust path | YAML / Serde path | Meridian v2 path | What matters |
| --- | --- | --- | --- |
| `email.subject_prefix` | `email.subject_prefix` | `messaging.subject_prefix` | Explicit group, hot, nullable, key required |
| `base_database.url` | `base-database.url` | `base-database.url` | Secret, coordinated, legacy split input in `database.rs` |
| `server.port` | `server.port` | `server.port` | Restart, instance override may win |
| `auth_clients` | `auth-clients` | `access.auth-clients` | Records keyed by `client_id`, preserve private columns |
| `observability.grafana.internal_url` | `observability.grafana.internal_url` | `observability.grafana__internal_url` | Nested key, check whether the service is enabled |

Trace field-level Serde renames and flattening first. The SDK normally replaces underscores in the section name with hyphens and joins nested keys with `__`. Explicit `group` wins. StackLoom groups unsectioned root leaves under `access`. Verify the mapping with `schema()`, `to_sets`, `project` and `assemble`. A dynamic key unknown to this build is ignored on projection. Import rejects unknown input paths.

### Choose the field policy

| Declaration on a leaf | Generated behavior | Required consumer work |
| --- | --- | --- |
| Ordinary string, boolean or supported integer, or explicit `hot` | Editable hot scalar unless a startup directive applies | Read a live snapshot or update the owning runtime service |
| `restart` | Managed access, restart | Construct the resource from startup config |
| `managed` | Managed access, coordinated | Plan a coordinated switch for related resources |
| `secret` | Secret access, coordinated | Keep write-only by default. Preserve existing visibility rules. |

Use the supported type and actual business constraints. Check `min`, `max`, `format`, `choices`, `requires`, `cases` and cross-field checks in `EnvConfig::validate`. File loading deserializes directly, so check which validations run in each path. Treat `revealable` and plaintext URL formats as explicit visibility decisions. Do not infer them from nearby secrets.

For an additive, optional hot string on `ServerConfig`, use this declaration.

```rust
#[meridian(hot, optional)]
pub announcement: Option<String>,
```

This maps to `server.announcement` with kind `string`, mode `hot`, editable, optional and nullable. Keep prior behavior when absent. For an optional startup-only field use `#[meridian(restart, optional)]` with a compatible type or default. Confirm the matching cluster operation is supported before promising rollout.

- `optional` permits an absent key. `nullable` permits explicit null. `Option<T>` supplies nullable. Without an explicit policy, `Option<T>` or a field-level Serde default also infers optional. With an explicit policy declare `optional` for omission and make Serde accept missing input. `assemble` omits null leaves before deserialization. Test missing, null, empty string, zero and false separately where relevant.
- `deployment` controls placement in the deployment document. Instance overrides require an eligible direct restart leaf marked `overridable` or string `instance_id`. Check profile overrides and enrollment. An override cannot enable an absent or null setting. Preserve `binding.anchor`, scope, v1 hash order, aliases and legacy conversion rules.
- In `backend/crates/app/src/lib.rs`, `app::start` retains the initial `Arc<EnvConfig>` and installs `Extension(live)`. To consume a hot value in a handler extract `Extension<LiveConfig>` and clone the current Arc with `let current = live.borrow().clone();` before awaiting. Use one snapshot per operation. For service-specific updates follow `watch.spawn_config` and `backend/crates/app/src/email_init.rs`. Check `hot_type`, `target` and any `skip_target` mappings. Keep in-flight operations on their original snapshot.
- Use `State::apply_config` for the current `spawn_config` path. It decodes the full replacement, including application validation. The mail-only shortcut described at the start of `backend/MERIDIAN.md` belongs to a different SDK path. A changed contract or known non-hot value defers the entire snapshot for restart, including simultaneous hot changes. A new hot snapshot reaches the callback only when hot values differ. Editing an annotation alone cannot refresh an existing pool or other captured value.

## Migration order

1. **Add.** Reuse an existing group where appropriate. Make older snapshots load with a compatible missing-value policy. Wire the reader and test old and new inputs. For a new required value, supply it to every relevant source before deploying a build that requires it. If necessary, ship a tolerant reader first. Check strict clients before changing their required shape. Older clients may receive only the original protocol projection. A dynamic field update alone does not require a new SDK version.
2. **Update.** Change an existing value at the effective source. A code default only affects inputs that use the default. When tightening bounds or changing type, check existing values and rollback compatibility before enforcing the new rule. For a Rust-only rename, preserve the external name with Serde. A Serde alias alone does not register a second Meridian key.
3. **Migrate a wire key or incompatible type.** Introduce a compatible second key, define precedence if both exist, and keep old readers working. Validate and migrate values, switch consumers, then retire the old key after checking running, scaled-out and rollback builds. Test both keys, either key alone, conflicts and rollback. The console rename removes the old definition. It does not provide dual reads.
4. **Retire.** Separate explicit null, removal of an optional value while keeping its rule, deletion of definition and value, and removal of application usage. Check dependent rules, other consumers and the last field in a group. Remove required reads or make them tolerant before dropping a key. Remove stale import inputs and overrides before a build rejects them. Clean up the retired declaration, conversions, readers, examples and tests within scope. Preserve historical releases and unrelated fields.

## Existing clusters

Generating Rust rules or running a local import does not change a published cluster. Inspect the active definitions independently. Use the actual deployment, project, environment, application, cluster and cluster ID. Verify current release, active instances, supported contracts and rollback builds before mutation.

- **Value only.** Preview the smallest patch. Ordinary publication requires cluster read and publish. Managed updates also require import. Omitted keys in a patch or merge retain existing values. Null must be allowed. For auth client records preserve identity and private columns. Do not round-trip redacted exports as complete configuration.
- **Editable structure.** Use configuration management and its field editor for editable strings, integers and booleans. Match the generated group, key, type, mode, constraints, optional and nullable flags. Structure edits require a platform admin with cluster read, import and publish. Removing an optional value uses a replacement document. Verify every other portable value is retained. Replacement can drop omitted optional editable or managed values. Deleting the last field also removes the group.
- **Protected structure.** Ordinary restructuring cannot add, change or drop a non-editable rule, even when the value is writable. Trusted v2 revisions require a platform admin with read, import and publish, a complete snapshot and matching rules. The `validate_secret_revision` path permits specific visibility or Redis format changes with values preserved, or coordinated splits and merges within a group with secrets on both sides and retained fields unchanged. It cannot add an arbitrary standalone secret. If unsupported, identify the required schema or protocol migration with the deployment owner. Do not relax protection, rebind or overwrite the cluster. See `../meridian/docs/operations.md`.
- **Release.** Verify the diff and scope. For API work match the previewed payload, `expected_release_id` and `preview_token`. Re-read and preview on conflict. Respect review, scheduling and rollout state. Coordinated changes require draining and the activate permission. With review enabled, check who may approve the candidate. Check both old and new activation policies when removing fields. For rollback check protocol compatibility and preserve concurrent changes. Protected revisions may require a reverse migration.

## Verification

- Field work starts in `backend/bin/monolith/src/meridian/tests.rs`. Use `derived_paths_roundtrip_with_existing_wire_names` for mapping, `dynamic_fields_do_not_override_known_settings` for projection, `managed_lists_overrides_and_restart_gate` for overrides and `mail_watch_tracks_applied_fields_and_preserves_in_flight_sends` for service behavior. Cover changed rules, old snapshots, invalid values and the actual consumer. Check the tracked `backend/config.yml.dev` example and `backend/MERIDIAN.md` when the external contract changes. Keep examples free of credentials.
- From `backend/` run `cargo test --locked -p monolith` for integration rules. For DB conversion add `cargo test --locked -p common config::database`. Build with `cargo build --locked -p monolith` for startup or SDK changes. Check the selected tests actually ran. Use isolated targets for runtime tests.
- `INFO monolith` with `Connected to Meridian` confirms initial retrieval and validation only. Check `RUST_LOG` and `rust-log.level`. Configured tracing starts after loading. Startup failure uses the default logger and a nonzero exit. Initialize tracing once and redact sensitive details.
- `GET /ping` checks HTTP. `GET /ready` checks business dependencies. In Meridian mode verify `GET /ready/config-watch` returns 200 after a successful heartbeat. Confirm the right instance is active and `observed` and `applied` equal the intended release version. Check `pending_restart` for non-hot changes and `validation_failed` for invalid replacements. Exercise a real consumer because an unknown field can still be acknowledged.
- Report what changed, the precise remaining cluster operations, activation or restart needs, rollback conditions and unverified behavior. Separate fixture, mock and live evidence.

## Source checks when behavior is unclear

Resolve versions from `backend/Cargo.toml` and `backend/Cargo.lock`. In `backend/` run `cargo tree --locked -p monolith -i meridian-config-protocol`. The checked SDK is 0.1.15. The workspace alias `meridian-client` means `meridian-config-client`. Use the resolved registry source if the sibling checkout is missing or differs. SDK release, application protocol, schema revision and configuration release are independent.

- Under `../meridian/sdk/rust/`, inspect `meridian-derive/src/lib.rs` for field generation and `meridian-protocol/src/lib.rs` for scope and snapshots. In `meridian-client/src/`, check `application.rs` for import, `config.rs` for projection, `layout.rs` for legacy binding, `managed.rs` for `Binding::read` and `State::apply_config`, and `lib.rs` and `health.rs` for watch status.
- Under `../meridian/backend/crates/`, check `domain/src/lib.rs` for validation and patches, `domain/src/editor.rs` for document and structure changes, `infra/src/releases.rs` for authorization and transactions and `infra/src/machine.rs` for client projection. The console actions are in `../meridian/frontend/apps/console/src/features/workspace/field-editor.tsx`. Verify deployed capabilities separately. Keep StackLoom business mappings in StackLoom.
