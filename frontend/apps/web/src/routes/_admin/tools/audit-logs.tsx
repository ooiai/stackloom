import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { AuditLogsPage } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/audit-logs")({
  validateSearch: validatePaginationSearch,
  component: AuditLogsPage,
})
