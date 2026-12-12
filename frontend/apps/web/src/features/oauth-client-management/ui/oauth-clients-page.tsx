import { OAuthClientsPageContainer } from "./oauth-clients-page-container"
import { OAuthClientMutateSheet } from "./oauth-client-mutate-sheet"
import { OAuthClientSecretDialog } from "./oauth-client-secret-dialog"
import { useOAuthClientsController } from "../model/use-oauth-clients-controller"

export function OAuthClientsPage() {
  const controller = useOAuthClientsController()
  return (
    <>
      <OAuthClientsPageContainer {...controller.view} />
      <OAuthClientMutateSheet {...controller.sheet} />
      <OAuthClientSecretDialog {...controller.secretDialog} />
    </>
  )
}
