import { createFileRoute } from "@tanstack/react-router"
import { useEffect } from "react"
import { toast } from "sonner"

import { accountApi } from "@/entities/account"
import { oauthProviderApi } from "@/features/authentication"
import { useI18n } from "@/shared/i18n/provider"
import { webSession } from "@/shared/api/http/session"
import { useRouter, useSearchParams } from "@/shared/routing/navigation"
import { buildRouteWithReturnTo, sanitizeReturnTo, takeOAuthReturnTo } from "@/shared/routing/return-to"

export const Route = createFileRoute("/_auth/oauth/callback")({
  component: OAuthCallbackRoute,
})

// Session changes remount the callback before navigation finishes. OAuth state is single-use.
let lastExchangeState: string | undefined

function OAuthCallbackRoute() {
  const { t } = useI18n()
  const router = useRouter()
  const params = useSearchParams()
  const code = params.get("code")
  const state = params.get("state")
  const provider = params.get("provider")

  useEffect(() => {
    if (state && state === lastExchangeState) return
    const sessionVersion = webSession.getVersion()
    const target = state ? takeOAuthReturnTo(state) : null
    const signin = target?.resume
      ? `/signin?resume=${encodeURIComponent(target.resume)}`
      : buildRouteWithReturnTo("/signin", target?.returnTo)

    if (!code || !state || !provider) {
      toast.error(t("auth.oauthCallback.invalidToken"))
      void router.replace(signin)
      return
    }

    lastExchangeState = state
    void oauthProviderApi
      .providerExchange(provider, code, state)
      .then(async (tokenData) => {
        if (webSession.getVersion() !== sessionVersion) return
        webSession.set(tokenData)
        toast.success(t("auth.oauthCallback.toast.success"))
        if (!target?.resume) {
          void router.replace(target?.returnTo ?? "/upms/users")
          return
        }
        const version = webSession.getVersion()
        const user = await accountApi.getProfile().catch(() => null)
        if (version !== webSession.getVersion()) return
        const path = user && webSession.takeReturnTo(target.resume, {
          user_id: user.id,
          tenant_id: user.tenant_id,
        })
        void router.replace(sanitizeReturnTo(path) ?? "/dashboard")
      })
      .catch(() => {
        if (webSession.getVersion() !== sessionVersion) return
        toast.error(t("auth.oauthCallback.exchangeFailed"))
        void router.replace(signin)
      })
  }, [code, provider, router, state, t])

  return <div className="flex min-h-svh items-center justify-center text-sm">{t("auth.oauthCallback.storing")}</div>
}
