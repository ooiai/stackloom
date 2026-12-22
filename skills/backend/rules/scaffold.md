# Backend schema-driven scaffold

Reference: `backend/scripts/new_backend_module.sh`. Inspect its help and target checks before execution; it writes code and crate exports. Do not run it to inspect an existing module.

## Actual contract

The script reads a matching `*create_<table>.sql` from `backend/migrations/<migration>/`, parses CREATE TABLE fields, generates domain/infra and optional HTTP files, and updates domain/infra crate exports. HTTP parent-state/router and app wiring remain manual. It uses Node internally as well as the shell.

Example for a genuinely new table/module (replace names with the authorized feature):

```sh
sh backend/scripts/new_backend_module.sh p=base table=widgets migration=basemigrate api-http=true
```

Supported naming overrides are `entity=<singular_snake_case>` and `Entity=<PascalCase>`. `p=base` defaults to `basemigrate`; `p=web` defaults to `webmigrate`; HTTP generation defaults to true. The old `new_module.sh` is not the maintained entrypoint.

## Safe use

1. Identify the owning crate/group and inspect existing target paths and migration schema. Add a new migration if required; never rewrite an applied migration for the parser.
2. Confirm the schema parser supports the needed fields and the selected create-table migration reflects what should be generated. It does not reconstruct every later ALTER migration or live database state.
3. Run only for absent targets. The script fails on existing paths; do not promise skip/overwrite safety or atomic rollback of partially generated files. Review its writes if it fails and remove only artifacts created by this invocation.
4. Complete domain validation, permission/tenant scope, SQL, error keys, DTO safety, audit and manual HTTP/app registrations. Generated schema-derived code is not production-complete business logic.
5. Review generated diffs and use the affected checks under AGENTS.md. Do not generate unrelated CRUD actions or placeholder abstractions merely because a template supports them.

Use [architecture](architecture.md), [HTTP](api-http.md), [SQLx](sqlx.md) and the current users module for implementation conventions. Schema generation does not authorize running migrations or deploying.

The root Make wrapper accepts `make nbm p=base table=widgets api_http=true`. It translates `api_http` into the script's `api-http` argument. Confirm target paths before running either entrypoint. The Web generator is a [separate command](../../frontend/rules/routing.md) with its own feature, manifest and permission checks.
