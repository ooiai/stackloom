import { useMutation, useQuery } from "@tanstack/react-query"
import { useI18n } from "@ooiai/stackloom-i18n"
import { useTheme } from "@ooiai/stackloom-ui/providers/theme-provider"

import { h5AuthApi, h5Session } from "@/entities/session"

import { h5AccountApi } from "../api/account.api"
import { executeH5Logout } from "../lib/account.helpers"

export function useAccountController() {
  const { locale, setLocale } = useI18n()
  const { theme, setTheme } = useTheme()
  const profileQuery = useQuery({
    queryKey: ["shared", "profile"],
    queryFn: h5AccountApi.getProfile,
  })
  const logoutMutation = useMutation({
    mutationFn: () =>
      executeH5Logout({
        logoutRemote: h5AuthApi.logout,
        clearSession: () => h5Session.clear(),
        navigateToSignin: () => window.location.replace("/signin"),
      }),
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
