import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"
import { toast } from "sonner"

import { oauthProviderApi } from "@/features/authentication"
import { useI18n } from "@/shared/i18n/provider"
import { STORAGE_ENUM } from "@/shared/config/enums"
import { setStorageItem } from "@/shared/lib/persisted-state/persisted-state"

export const Route = createFileRoute("/_auth/oauth/callback")({
  component: OAuthCallbackRoute,
})

function OAuthCallbackRoute() {
  const { t } = useI18n()
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get("code")
    const state = params.get("state")
    const provider = params.get("provider")

    if (!code || !state || !provider) {
      toast.error(t("auth.oauthCallback.invalidToken"))
      void navigate({ to: "/signin", replace: true })
      return
    }

    void oauthProviderApi
      .providerExchange(provider, code, state)
      .then((tokenData) => {
        setStorageItem(
          STORAGE_ENUM.TOKEN,
          JSON.stringify(tokenData),
          tokenData.refresh_expires_at
        )
        toast.success(t("auth.oauthCallback.toast.success"))
        void navigate({ to: "/upms/users", replace: true })
      })
      .catch(() => {
        toast.error(t("auth.oauthCallback.exchangeFailed"))
        void navigate({ to: "/signin", replace: true })
      })
  }, [navigate, t])

  return <div className="flex min-h-svh items-center justify-center text-sm">{t("auth.oauthCallback.storing")}</div>
}
