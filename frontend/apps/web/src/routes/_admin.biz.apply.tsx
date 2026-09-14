import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { TenantApplyPageView, useTenantApplyController } from "@/features/tenant-application-review"

export const Route = createFileRoute("/_admin/biz/apply" )({ validateSearch: validatePaginationSearch, component: TenantApplyRoute })
function TenantApplyRoute() {
  return <TenantApplyPageView {...useTenantApplyController().view} />
}
