import { webSession } from "@/shared/api/http/session"
import { ROUTER_ENUM } from "@/shared/config/enums"
import { navigateTo } from "./navigation-runtime"
import { resolveLocalReturnTo } from "@ooiai/stackloom-toolkit/return-to"

export function sanitizeReturnTo(returnTo?: string | null): string | null {
  return resolveLocalReturnTo(returnTo, "", [ROUTER_ENUM.SIGNIN, "/oauth/callback"]) || null
}

// The provider round trip replaces the document. Only its matching callback may consume the path.
export function rememberOAuthReturnTo(redirectUrl: string, returnTo: string | null, resume: string | null) {
  const path = sanitizeReturnTo(returnTo)
  if (!path && !resume) return
  const state = new URL(redirectUrl, window.location.href).searchParams.get("state")
  try {
    if (state) sessionStorage.setItem(`oauth:returnTo:${state}`, JSON.stringify({ path, resume }))
  } catch {
    // Storage may be disabled. Continue login with the default destination.
  }
}

export function takeOAuthReturnTo(state: string) {
  const key = `oauth:returnTo:${state}`
  try {
    const value = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    const saved = JSON.parse(value ?? "null")
    return {
      returnTo: sanitizeReturnTo(saved?.path),
      resume: typeof saved?.resume === "string" ? saved.resume : null,
    }
  } catch {
    return null
  }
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
  if (typeof window === "undefined" || window.location.pathname === ROUTER_ENUM.SIGNIN) {
    return
  }

  const path = getCurrentReturnTo()
  const search = path && webSession.signinSearch(path).toString()
  void navigateTo(search ? `/signin?${search}` : ROUTER_ENUM.SIGNIN, true)
}
