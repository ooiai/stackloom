# Web log explorer

Log pages live in `frontend/apps/web/src/features/log-explorer/` with thin route composition under `frontend/apps/web/src/routes/`. API calls/contracts stay in `log-explorer/api/`, controllers in `model/`, views/columns/detail sheets in `ui/`.

System, audit and operation logs remain distinct datasets. Preserve endpoint-specific filters, pagination, timestamps and response fields. Retention settings have their own API in the same feature; do not put log DTOs in a global types directory or another feature.

Reuse existing page header, filters, DataGrid and detail sheets. Keep trace/request IDs copyable, JSON readable in details, status badges and localized empty values. Do not turn large raw payloads into unbounded table cells or expose backend-redacted secrets.

Use the Web `logs` message module in both locales. Admin navigation is backend-menu driven through the navigation entity/shell, not a static frontend menu edit. New routes require appropriate backend permissions/menu data when that is in scope.

H5 currently owns an inbox, not the admin log explorer. Do not copy Web log pages into H5 for symmetry. Select focused contract/message/UI checks under AGENTS.md.
