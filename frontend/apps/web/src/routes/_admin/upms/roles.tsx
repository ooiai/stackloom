import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { RolesPage } from "@/features/role-management"
export const Route = createFileRoute("/_admin/upms/roles")({
  validateSearch: validateTreeSearch,
  component: RolesPage,
})
