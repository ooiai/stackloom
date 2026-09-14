import { queryOptions } from "@tanstack/react-query"
import { accountApi } from "../api/account.api"
import { HEADER_SHARED_STALE_TIME } from "./use-header-context"

export const ACCOUNT_PROFILE_QUERY_KEY = ["shared", "profile", "self"] as const
export const accountProfileQueryOptions = () =>
  queryOptions({
    queryKey: ACCOUNT_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => accountApi.getProfile(signal),
    staleTime: HEADER_SHARED_STALE_TIME,
    refetchOnMount: true,
  })
