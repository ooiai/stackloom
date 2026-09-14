import { createFileRoute } from "@tanstack/react-router"
import { useSyncExternalStore } from "react"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

import {
  ForgotPasswordDialog,
  SigninPageView,
  SigninTenantDialog,
  useSigninController,
} from "@/features/authentication"

export const Route = createFileRoute("/_auth/signin")({
  component: SigninRoute,
})

function SigninRoute() {
  const { dialog, recovery, view } = useSigninController()
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  if (!mounted) return <SpinnerOverlay visible delay={300} />

  return (
    <>
      <SigninPageView {...view} />
      <SigninTenantDialog {...dialog} />
      <ForgotPasswordDialog {...recovery} />
    </>
  )
}
