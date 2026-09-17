import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { usePermissionAccess } from "@/entities/account"
import { monitorApi } from "../api/monitor.api"
import { useSnapshotHistory } from "./use-snapshot-history"

export const CLUSTER_MONITOR_PERMISSION = "SYSTEM:MONITOR:CLUSTER_METRICS"
export const CLUSTER_PAGE_SIZE = 20

export function useClusterMonitor() {
  const access = usePermissionAccess()
  const allowed = access.hasPerm(CLUSTER_MONITOR_PERMISSION)
  const [offset, setOffset] = useState(0)
  const [selection, setSelection] = useState<string | null>(null)
  const query = useQuery({
    queryKey: [
      "monitor",
      "cluster",
      access.user?.id,
      access.user?.tenant_id,
      offset,
      selection,
    ],
    queryFn: () =>
      monitorApi.getClusterMetrics({
        offset,
        limit: CLUSTER_PAGE_SIZE,
        selected_id: selection,
      }),
    enabled: allowed && !access.isLoading,
    refetchInterval: 30_000,
    staleTime: 2_000,
    gcTime: 0,
    retry: false,
  })
  // Revocation and upstream failure must never display cached privileged snapshots.
  const data = allowed && !query.isError ? query.data : undefined
  const snapshot =
    data?.available && data.sample_fresh
      ? (data.snapshot ?? undefined)
      : undefined
  const history = useSnapshotHistory(snapshot)
  return {
    allowed,
    accessLoading: access.isLoading,
    query,
    data,
    history,
    offset,
    setOffset,
    selection,
    setSelection,
  }
}
