import { createFileRoute } from "@tanstack/react-router"
import { Suspense, useSyncExternalStore } from "react"

import { SignupPageView, useSignupController } from "@/features/authentication"

export const Route = createFileRoute("/_auth/signup/email")({
  component: EmailSignupRoute,
})

function EmailSignupRoute() {
  const { view } = useSignupController("email")
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  if (!mounted) return null
  return (
    <Suspense fallback={null}>
      <SignupPageView {...view} />
    </Suspense>
  )
}
