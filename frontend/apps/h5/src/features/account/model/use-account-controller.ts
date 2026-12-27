import { useMutation, useQuery } from "@tanstack/react-query"
import { useI18n } from "@ooiai/stackloom-i18n"
import { useTheme } from "@ooiai/stackloom-ui/providers/theme-provider"

import { h5AuthApi, h5Session, redirectToSignin } from "@/entities/session"

import { h5AccountApi } from "../api/account.api"
import { executeH5Logout } from "../lib/account.helpers"

export function useAccountController() {
  const { locale, setLocale } = useI18n()
  const { theme, setTheme } = useTheme()
  const profileQuery = useQuery({
    queryKey: ["shared", "profile"],
    queryFn: async () => {
      const version = h5Session.getVersion()
      const profile = await h5AccountApi.getProfile()
      h5Session.rememberProfile(profile, version)
      return profile
    },
  })
  const logoutMutation = useMutation({
    mutationFn: () => {
      const version = h5Session.getVersion()
      return executeH5Logout({
        logoutRemote: h5AuthApi.logout,
        clearSession: () => h5Session.clear(),
        navigateToSignin: redirectToSignin,
        isCurrentSession: () => h5Session.getVersion() === version,
      })
    },
  })

  return {
    view: {
      profile: profileQuery.data ?? null,
      isLoading: profileQuery.isPending,
      isError: profileQuery.isError,
      isLoggingOut: logoutMutation.isPending,
      locale,
      theme,
      onRetry: () => void profileQuery.refetch(),
      onLocaleChange: setLocale,
      onThemeChange: setTheme,
      onLogout: () => logoutMutation.mutate(),
    },
  }
}
