import { useEffect, type ReactNode } from "react"

import { useI18n } from "@ooiai/stackloom-i18n"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"

import { redirectToSignin } from "@/entities/session"
import { useAuthVerification } from "@/features/authentication/model/use-auth-verification"

export function ProtectedH5Route({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { isAuthenticated, isLoading } = useAuthVerification()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) redirectToSignin()
  }, [isAuthenticated, isLoading])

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
