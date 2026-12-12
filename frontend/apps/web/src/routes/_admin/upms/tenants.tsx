import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { TenantsPage } from "@/features/tenant-management"
export const Route = createFileRoute("/_admin/upms/tenants")({
  validateSearch: validateTreeSearch,
  component: TenantsPage,
})
