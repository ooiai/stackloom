import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useI18n } from "@/shared/i18n/provider"
import { accountApi } from "../api/account.api"
import type { UserData } from "../api/account.contracts"
import { usePermissionAccess } from "./use-permission-access"

type DirectoryUser = Pick<UserData, "id" | "nickname" | "username">

function directoryUser({ id, username, nickname }: DirectoryUser) {
  return { id, username, nickname }
}

export function formatDirectoryUser(user: DirectoryUser, locale: string) {
  const nickname = user.nickname?.trim()
  if (!nickname || nickname === user.username) return user.username
  return locale === "zh-CN"
    ? `${nickname}（${user.username}）`
    : `${nickname} (${user.username})`
}

export function useDirectoryUser(id: string | null | undefined) {
  const { t, locale } = useI18n()
  const { user, hasPerm } = usePermissionAccess()
  const client = useQueryClient()
  const canGet = hasPerm("BACKEND::USER::GET")
  const canSearch = hasPerm("BACKEND::USER::PAGE")
  const scope = [user?.tenant_id, user?.id, canGet, canSearch]
  const key = (userId?: string | null) => [
    "base",
    "users",
    "label",
    ...scope,
    userId,
  ]
  const self = user?.id === id ? user : null
  const query = useQuery<DirectoryUser>({
    queryKey: key(id),
    queryFn: async ({ signal }) => {
      const user = await accountApi.getDirectoryUser(
        { id: id! },
        { signal, skipErrorHandler: true }
      )
      return directoryUser(user)
    },
    enabled: !!id && !self && canGet,
    retry: false,
    staleTime: 60_000,
  })
  const current = self ?? (query.isError ? null : query.data)
  const label = !id
    ? ""
    : current
      ? formatDirectoryUser(current, locale)
      : query.isLoading
        ? t("common.loading.default")
        : t("common.misc.userUnavailable")

  return {
    label,
    scope,
    canSearch,
    remember: (selected: DirectoryUser) =>
      client.setQueryData(key(selected.id), directoryUser(selected)),
  }
}
