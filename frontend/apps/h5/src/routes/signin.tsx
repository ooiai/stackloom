import { createFileRoute } from "@tanstack/react-router"

import { SigninPage } from "@/features/authentication"
import { resolveReturnTo } from "@/shared/routing/return-to"

export const Route = createFileRoute("/signin")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: resolveReturnTo(search.returnTo),
  }),
  component: SigninRoute,
})

function SigninRoute() {
  const { returnTo } = Route.useSearch()
  return <SigninPage returnTo={returnTo} />
}
