import { createFileRoute } from "@tanstack/react-router"
import { useSyncExternalStore } from "react"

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

  if (!mounted) return null

  return (
    <>
      <SigninPageView {...view} />
      <SigninTenantDialog {...dialog} />
      <ForgotPasswordDialog {...recovery} />
    </>
  )
}
