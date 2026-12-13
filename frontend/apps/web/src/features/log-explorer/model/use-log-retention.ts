import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useI18n } from "@/shared/i18n/provider"
import { logRetentionApi } from "../api/log-retention.api"

export type RetentionLogType = "system_log" | "audit_log" | "operation_log"

/** Mount for one open editor. Background reads never overwrite its draft. */
export function useLogRetention(
  logType: RetentionLogType,
  onSaved: () => void,
) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const queryKey = ["logs", "retention", logType]
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => logRetentionApi.getPolicy(logType, signal),
    refetchOnMount: "always",
  })
  const [draft, setSelectedDays] = useState<number | null | undefined>(
    undefined,
  )
  const selectedDays =
    draft === undefined ? (query.data?.retention_days ?? null) : draft
  const mutation = useMutation({
    mutationFn: (days: number | null) =>
      logRetentionApi.updatePolicy(logType, days),
    onSuccess: (policy) => {
      queryClient.setQueryData(queryKey, policy)
      toast.success(t("logs.retention_updated"))
      onSaved()
    },
  })
  const error = mutation.error ?? query.error
  return {
    policy: query.data,
    selectedDays,
    setSelectedDays,
    isLoading: query.isPending || mutation.isPending,
    error: error ? error.message || t("errors.http.unknown") : null,
    retry: () => {
      void query.refetch()
    },
    handleSave: () => {
      if (query.data && !mutation.isPending) mutation.mutate(selectedDays)
    },
  }
}
