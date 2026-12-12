import { createFileRoute } from "@tanstack/react-router"
import { Suspense, useSyncExternalStore } from "react"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

import { SignupPageView, useSignupController } from "@/features/authentication"

export const Route = createFileRoute("/_auth/signup")({
  component: SignupRoute,
})

function SignupRoute() {
  const { view } = useSignupController("phone")
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  if (!mounted) return <SpinnerOverlay visible delay={300} />
  return (
    <Suspense fallback={<SpinnerOverlay visible delay={300} />}>
      <SignupPageView {...view} />
    </Suspense>
  )
}
