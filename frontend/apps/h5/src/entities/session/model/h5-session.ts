import { STACKLOOM_H5_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import { createSessionStore } from "@ooiai/stackloom-auth/session-store"

import { createH5Runtime } from "../../../shared/api/h5-runtime.ts"
import { resolveReturnTo } from "../../../shared/routing/return-to.ts"

export const h5Session = createSessionStore(STACKLOOM_H5_AUTH_PROFILE)
let navigate: ((href: string) => Promise<void>) | undefined
export function setH5SessionNavigator(handler: (href: string) => Promise<void>) {
  navigate = handler
}
export function navigateH5Session(href: string) {
  const safeHref = resolveReturnTo(href, "/signin")
  if (navigate) return navigate(safeHref)
  if (typeof window !== "undefined") window.location.replace(safeHref)
}

function redirectToSignin() {
  if (typeof window === "undefined") return
  const returnTo = resolveReturnTo(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  )
  // The signin URL is constructed here; only returnTo is user-controlled.
  const href = `/signin?returnTo=${encodeURIComponent(returnTo)}`
  if (navigate) void navigate(href)
  else window.location.replace(href)
}

const h5Runtime = createH5Runtime({
  tokenStore: h5Session,
  getSessionVersion: h5Session.getVersion,
  refreshTokens: h5Session.refresh,
  onAuthenticationLost: redirectToSignin,
})

export const h5Http = h5Runtime.http
export const h5AuthApi = h5Runtime.authApi
export const setH5HttpErrorHandler = h5Runtime.setErrorHandler

export function hasH5Session(): boolean {
  const token = h5Session.get()
  return Boolean(token?.access_token && token.refresh_token)
}
