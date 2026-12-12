import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { isAxiosError } from "axios"
import type { usePermissionAccess } from "@/entities/account"
import { monitorApi } from "../api/monitor.api"
import { useSnapshotHistory } from "./use-snapshot-history"

export const CLUSTER_MONITOR_PERMISSION = "SYSTEM:MONITOR:CLUSTER_METRICS"
export const CLUSTER_PAGE_SIZE = 20
const POLL_INTERVAL = 30_000

export function useMonitorController(
  access: ReturnType<typeof usePermissionAccess>
) {
  const [selection, setSelection] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const identity = [access.user?.id, access.user?.tenant_id] as const
  const clusterAllowed = access.hasPerm(CLUSTER_MONITOR_PERMISSION)
  const readLocal = selection === null && Boolean(access.user) && access.isReady

  const local = useQuery({
    queryKey: ["monitor", "metrics", ...identity],
    queryFn: ({ signal }) => monitorApi.getMetrics(signal),
    enabled: readLocal,
    refetchInterval: POLL_INTERVAL,
    staleTime: 2_000,
  })
  const directory = useQuery({
    queryKey: ["monitor", "cluster", ...identity, clusterAllowed, selection, offset],
    queryFn: ({ signal }) =>
      monitorApi.getClusterMetrics(
        { offset, limit: CLUSTER_PAGE_SIZE, selected_id: selection },
        signal
      ),
    enabled: clusterAllowed,
    placeholderData: (previous, previousQuery) => {
      // Keep this directory page usable while a different reporter's snapshot loads.
      if (
        !selection ||
        !previous?.available ||
        previousQuery?.state.status !== "success" ||
        previousQuery.queryKey.at(-1) !== offset
      )
        return undefined
      return {
        ...previous,
        selected: null,
        snapshot: null,
        redis_pool: null,
        sample_fresh: false,
      }
    },
    refetchInterval: ({ state }) => {
      if (isAxiosError(state.error) && state.error.response?.status === 403)
        return false
      return state.data?.configured === false ? false : POLL_INTERVAL
    },
    staleTime: 2_000,
    gcTime: 0,
    retry: false,
  })

  const metrics = access.isReady && !local.isError ? local.data : undefined
  const cluster =
    clusterAllowed && !directory.isError ? directory.data : undefined
  const selected =
    cluster?.available && cluster.selected?.id === selection
      ? cluster.selected
      : null
  const snapshot = selected && cluster?.sample_fresh ? cluster.snapshot : null
  const history = useSnapshotHistory(
    selection === null ? metrics?.snapshot : (snapshot ?? undefined)
  )

  function refresh() {
    if (access.isError) {
      void access.refetch()
      return
    }
    if (readLocal) void local.refetch()
    if (clusterAllowed) void directory.refetch()
  }

  return {
    selection,
    setSelection,
    offset,
    setOffset,
    cluster,
    selected,
    snapshot,
    history,
    metrics,
    localError: local.isError || access.isError,
    directoryError: directory.isError,
    isSelecting: directory.isPlaceholderData,
    isFetching:
      (access.isError && access.isFetching) ||
      (readLocal && local.isFetching) ||
      (clusterAllowed && directory.isFetching),
    canRefresh: access.isError || readLocal || clusterAllowed,
    refresh,
  }
}
