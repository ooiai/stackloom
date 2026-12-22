# Web log explorer

Log pages live in `frontend/apps/web/src/features/log-explorer/` with thin route composition under `frontend/apps/web/src/routes/`. API calls/contracts stay in `log-explorer/api/`, controllers in `model/`, views/columns/detail sheets in `ui/`.

System, audit and operation logs remain distinct datasets. Preserve endpoint-specific filters, pagination, timestamps and response fields. Retention settings have their own API in the same feature; do not put log DTOs in a global types directory or another feature.

Trace `api/log.api.ts` to POST `/apiv1/base/logs/{system,audit,operation}/page`. For retention, `api/log-retention.api.ts` posts to `/apiv1/base/logs/retention/get` and `/update` with `log_type`. The update payload, response, `api/log.contracts.ts` and `model/use-log-retention.ts` use `retention_days`.

- A draft of `undefined` follows the fetched policy. Explicit `null` means retain all. A number selects days. Preserve an unsaved choice during background refetches. Do not infer a default from a loading or failed query.
- The mutation populates a cache key scoped by log type. To verify persistence, reopen and check the fresh response for that type, including numeric and keep-all choices. Check another type is unchanged. See [backend retention](../../backend/rules/logging.md#retention-and-cleanup) for default seeding and scheduled deletion.

Reuse existing page header, filters, DataGrid and detail sheets. Keep trace/request IDs copyable, JSON readable in details, status badges and localized empty values. Do not turn large raw payloads into unbounded table cells or expose backend-redacted secrets.

Use the Web `logs` message module in both locales. Admin navigation is backend-menu driven through the navigation entity/shell, not a static frontend menu edit. New routes require appropriate backend permissions/menu data when that is in scope.

H5 currently owns an inbox, not the admin log explorer. Do not copy Web log pages into H5 for symmetry. Select focused contract/message/UI checks under AGENTS.md.
