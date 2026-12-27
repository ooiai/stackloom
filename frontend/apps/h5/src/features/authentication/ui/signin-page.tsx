import { useSyncExternalStore } from "react"

import { useSigninController } from "../model/use-signin-controller"
import { SigninPageView } from "./signin-page-view"
import { SigninTenantDialog } from "./signin-tenant-dialog"

export function SigninPage({ returnTo, resume }: { returnTo: string; resume?: string }) {
  const { dialog, view } = useSigninController({ returnTo, resume })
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
