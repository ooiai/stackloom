import { createFileRoute } from "@tanstack/react-router"

import { AccountPageView, useAccountController } from "@/features/account"

export const Route = createFileRoute("/_authenticated/account")({
  component: AccountRoute,
})

function AccountRoute() {
  const { view } = useAccountController()
  return <AccountPageView {...view} />
}
