import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { MenusPage } from "@/features/menu-management"
export const Route = createFileRoute("/_admin/upms/menus")({
  validateSearch: validateTreeSearch,
  component: MenusPage,
})
