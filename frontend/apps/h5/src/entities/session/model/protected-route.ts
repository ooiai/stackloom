import { resolveReturnTo } from "../../../shared/routing/return-to.ts"

export interface ProtectedRouteState {
  currentHref: string
  hasSession: boolean
}

export function resolveProtectedRoute({
  currentHref,
  hasSession,
}: ProtectedRouteState) {
  if (hasSession) return null

  return {
    to: "/signin" as const,
    search: { returnTo: resolveReturnTo(currentHref) },
  }
}
