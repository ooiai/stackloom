import { STACKLOOM_H5_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import { createBrowserTokenStore } from "@ooiai/stackloom-auth/token-store"

import { createH5Runtime } from "../../../shared/api/h5-runtime.ts"
import { resolveReturnTo } from "../../../shared/routing/return-to.ts"

export const h5Session = createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)

function redirectToSignin() {
  if (typeof window === "undefined") return
  const returnTo = resolveReturnTo(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  )
  window.location.replace(`/signin?returnTo=${encodeURIComponent(returnTo)}`)
}

const h5Runtime = createH5Runtime({
  tokenStore: h5Session,
  onAuthenticationLost: redirectToSignin,
})

export const h5Http = h5Runtime.http
export const h5AuthApi = h5Runtime.authApi
export const setH5HttpErrorHandler = h5Runtime.setErrorHandler

export function hasH5Session(): boolean {
  const token = h5Session.get()
  return Boolean(token?.access_token && token.refresh_token)
}
