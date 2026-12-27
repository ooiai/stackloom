import { queryOptions } from "@tanstack/react-query"
import { webSession } from "@/shared/api/http/session"
import { accountApi } from "../api/account.api"
import { HEADER_SHARED_STALE_TIME } from "./use-header-context"

export const ACCOUNT_PROFILE_QUERY_KEY = ["shared", "profile", "self"] as const
export const accountProfileQueryOptions = () =>
  queryOptions({
    queryKey: ACCOUNT_PROFILE_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const version = webSession.getVersion()
      const profile = await accountApi.getProfile(signal)
      webSession.rememberProfile(profile, version)
      return profile
    },
    staleTime: HEADER_SHARED_STALE_TIME,
    refetchOnMount: true,
  })
