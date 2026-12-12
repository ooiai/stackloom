import { Outlet, createFileRoute, redirect } from "@tanstack/react-router"

import { hasH5Session, resolveProtectedRoute } from "@/entities/session"
import { ProtectedH5Route } from "@/features/authentication"
import { MobileShell } from "@/widgets/mobile-shell"

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ location }) => {
    if (typeof window === "undefined") return

    const signinRedirect = resolveProtectedRoute({
      currentHref: `${location.pathname}${location.searchStr}${location.hash}`,
      hasSession: hasH5Session(),
    })
    if (signinRedirect) throw redirect(signinRedirect)
  },
  component: AuthenticatedRoute,
})

function AuthenticatedRoute() {
  return (
    <ProtectedH5Route>
      <MobileShell>
        <Outlet />
      </MobileShell>
    </ProtectedH5Route>
  )
}
