import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { SystemLogDetailSheet, SystemLogsPageView, useSystemLogsController } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/system-logs" )({ validateSearch: validatePaginationSearch, component: SystemLogsRoute })
function SystemLogsRoute() { const { view, detail } = useSystemLogsController(); return <><SystemLogsPageView {...view} /><SystemLogDetailSheet open={detail.open} log={detail.log} onOpenChange={(open) => { if (!open) detail.onClose() }} /></> }
