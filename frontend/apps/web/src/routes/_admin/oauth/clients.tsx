import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { OAuthClientsPage } from "@/features/oauth-client-management"
export const Route = createFileRoute("/_admin/oauth/clients")({
  validateSearch: validatePaginationSearch,
  component: OAuthClientsPage,
})
