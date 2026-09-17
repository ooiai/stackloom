import { useQuery } from "@tanstack/react-query"
import { usePermissionAccess } from "@/entities/account"
import { observabilityApi } from "../api/observability.api"

export function useObservability() {
  const access = usePermissionAccess()
  const allowed = access.hasPerm("SYSTEM:OBSERVABILITY:READ")
  const query = useQuery({
    queryKey: [
      "observability",
      "status",
      access.user?.id,
      access.user?.tenant_id,
    ],
    queryFn: observabilityApi.status,
    enabled: allowed,
    staleTime: 15_000,
    gcTime: 0,
    refetchInterval: 30_000,
    retry: false,
  })
  return { query, allowed, accessLoading: access.isLoading }
}
