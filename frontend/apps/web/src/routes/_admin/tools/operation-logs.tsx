import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { OperationLogsPage } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/operation-logs")({
  validateSearch: validatePaginationSearch,
  component: OperationLogsPage,
})
