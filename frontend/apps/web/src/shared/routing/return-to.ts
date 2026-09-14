import { ROUTER_ENUM } from "@/shared/config/enums"
import { navigateTo } from "./navigation-runtime"
import { resolveLocalReturnTo } from "@ooiai/stackloom-toolkit/return-to"

export function sanitizeReturnTo(returnTo?: string | null): string | null {
  return resolveLocalReturnTo(returnTo, "", [ROUTER_ENUM.SIGNIN]) || null
}

export function buildRouteWithReturnTo(route: string, returnTo?: string | null): string {
  const safeReturnTo = sanitizeReturnTo(returnTo)
  if (!safeReturnTo) {
    return route
  }

  return `${route}?returnTo=${encodeURIComponent(safeReturnTo)}`
}

export function buildSigninWithReturnTo(returnTo: string): string {
  return buildRouteWithReturnTo(ROUTER_ENUM.SIGNIN, returnTo)
}

export function buildInviteSignupUrl(inviteCode: string): string {
  return `${ROUTER_ENUM.SIGNUP}?inviteCode=${encodeURIComponent(inviteCode)}`
}

export function getCurrentReturnTo(): string | null {
  if (typeof window === "undefined") {
    return null
  }

  return sanitizeReturnTo(`${window.location.pathname}${window.location.search}${window.location.hash}`)
}

export function redirectToSigninWithCurrentPath(): void {
  if (typeof window === "undefined") {
    return
  }

  void navigateTo(buildRouteWithReturnTo(
    ROUTER_ENUM.SIGNIN,
    getCurrentReturnTo()
  ), true)
}
