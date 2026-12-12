import { createFileRoute } from "@tanstack/react-router"

import { UsersPage } from "@/features/user-management"
import { validatePaginationSearch } from "@/shared/routing/pagination-search"

export const Route = createFileRoute("/_admin/upms/users")({
  validateSearch: validatePaginationSearch,
  component: UsersPage,
})
