import { createFileRoute } from "@tanstack/react-router"
import { TenantApplyPageView, useTenantApplyController } from "@/features/tenant-application-review"

export const Route = createFileRoute("/_admin/biz/apply")({ component: TenantApplyRoute })
function TenantApplyRoute() {
  return <TenantApplyPageView {...useTenantApplyController().view} />
}
