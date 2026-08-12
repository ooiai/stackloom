import { createFileRoute } from "@tanstack/react-router"
import { useSyncExternalStore } from "react"

import {
  SigninPageView,
  SigninTenantDialog,
  useSigninController,
} from "@/features/authentication"
import { resolveReturnTo } from "@/shared/routing/return-to"

export const Route = createFileRoute("/signin")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: resolveReturnTo(search.returnTo),
  }),
  component: SigninRoute,
})

function SigninRoute() {
  const search = Route.useSearch()
  const { dialog, view } = useSigninController({ returnTo: search.returnTo })
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  if (!mounted) return null

  return (
    <>
      <SigninPageView {...view} />
      <SigninTenantDialog {...dialog} />
    </>
  )
}
