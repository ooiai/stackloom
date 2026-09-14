import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { AuditLogDetailSheet, AuditLogsPageView, useAuditLogsController } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/audit-logs" )({ validateSearch: validatePaginationSearch, component: AuditLogsRoute })
function AuditLogsRoute() { const { view, detail } = useAuditLogsController(); return <><AuditLogsPageView {...view} /><AuditLogDetailSheet open={detail.open} log={detail.log} onOpenChange={(open) => { if (!open) detail.onClose() }} /></> }
