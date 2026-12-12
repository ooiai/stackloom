import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { SystemLogsPage } from "@/features/log-explorer"
export const Route = createFileRoute("/_admin/tools/system-logs")({
  validateSearch: validatePaginationSearch,
  component: SystemLogsPage,
})
