import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useRef } from "react"
import { toast } from "sonner"

import { oauthProviderApi } from "@/features/authentication"
import { useI18n } from "@/shared/i18n/provider"
import { webSession } from "@/shared/api/http/session"
import { useSearchParams } from "@/shared/routing/navigation"

export const Route = createFileRoute("/_auth/oauth/callback")({
  component: OAuthCallbackRoute,
})

function OAuthCallbackRoute() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const params = useSearchParams()
  const code = params.get("code")
  const state = params.get("state")
  const provider = params.get("provider")
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const sessionVersion = webSession.getVersion()

    if (!code || !state || !provider) {
      toast.error(t("auth.oauthCallback.invalidToken"))
      void navigate({ to: "/signin", replace: true })
      return
    }

    void oauthProviderApi
      .providerExchange(provider, code, state)
      .then((tokenData) => {
        if (webSession.getVersion() !== sessionVersion) return
        webSession.set(tokenData)
        toast.success(t("auth.oauthCallback.toast.success"))
        void navigate({ to: "/upms/users", replace: true })
      })
      .catch(() => {
        if (webSession.getVersion() !== sessionVersion) return
        toast.error(t("auth.oauthCallback.exchangeFailed"))
        void navigate({ to: "/signin", replace: true })
      })
  }, [code, navigate, provider, state, t])

  return <div className="flex min-h-svh items-center justify-center text-sm">{t("auth.oauthCallback.storing")}</div>
}
