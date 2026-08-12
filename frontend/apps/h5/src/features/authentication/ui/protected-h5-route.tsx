import { useEffect, useRef, type ReactNode } from "react"

import { useI18n } from "@ooiai/stackloom-i18n"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { useLocation, useNavigate } from "@tanstack/react-router"

import { resolveProtectedRoute } from "@/entities/session"
import { useAuthVerification } from "@/features/authentication/model/use-auth-verification"

export function ProtectedH5Route({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { isAuthenticated, isLoading } = useAuthVerification()
  const location = useLocation()
  const navigate = useNavigate()
  const protectedReturnTo = useRef(
    `${location.pathname}${location.searchStr}${location.hash}`,
  )

  useEffect(() => {
    if (isLoading || isAuthenticated) return
    const signinRedirect = resolveProtectedRoute({
      currentHref: protectedReturnTo.current,
      hasSession: false,
    })
    if (signinRedirect) {
      void navigate({ ...signinRedirect, replace: true })
    }
  }, [isAuthenticated, isLoading, navigate])

  if (isLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" />
        {t("auth.guard.verifying")}
      </main>
    )
  }

  return isAuthenticated ? children : null
}
