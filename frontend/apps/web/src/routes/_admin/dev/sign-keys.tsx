import { createFileRoute } from "@tanstack/react-router"
import { SignKeysPageView, useSignKeysController } from "@/features/sign-key-management"

export const Route = createFileRoute("/_admin/dev/sign-keys")({ component: SignKeysRoute })
function SignKeysRoute() {
  return <SignKeysPageView {...useSignKeysController().view} />
}
