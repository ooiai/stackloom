import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { OperationLogDetailSheet, OperationLogsPageView, useOperationLogsController } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/operation-logs" )({ validateSearch: validatePaginationSearch, component: OperationLogsRoute })
function OperationLogsRoute() { const { view, detail } = useOperationLogsController(); return <><OperationLogsPageView {...view} /><OperationLogDetailSheet open={detail.open} log={detail.log} onOpenChange={(open) => { if (!open) detail.onClose() }} /></> }
