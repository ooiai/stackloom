import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { OAuthClientsPageContainer, OAuthClientMutateSheet, OAuthClientSecretDialog, useOAuthClientsController } from "@/features/oauth-client-management"
export const Route = createFileRoute("/_admin/oauth/clients" )({ validateSearch: validatePaginationSearch, component: OAuthClientsRoute })
function OAuthClientsRoute() {
  const controller = useOAuthClientsController()
  return <><OAuthClientsPageContainer {...controller.view} /><OAuthClientMutateSheet {...controller.sheet} /><OAuthClientSecretDialog {...controller.secretDialog} /></>
}
