import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { PermsPage } from "@/features/permission-management"
export const Route = createFileRoute("/_admin/upms/perms")({
  validateSearch: validateTreeSearch,
  component: PermsPage,
})
