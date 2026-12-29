"use client"

import { useCallback, useState } from "react"

import { invalidateHeaderSharedQueries } from "@/entities/account"
import { useI18n } from "@/shared/i18n/provider"
import { accessControlApi } from "@/entities/access-control"
import { roleApi } from "@/features/role-management/api/role.api"
import type { RoleData } from "@/features/role-management/api/role.contracts"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

interface AssignPermsDialogState {
  open: boolean
  role: RoleData | null
}

const DEFAULT_STATE: AssignPermsDialogState = {
  open: false,
  role: null,
}

export function useRoleAssignPerms() {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const [dialog, setDialog] = useState<AssignPermsDialogState>(DEFAULT_STATE)

  const permsQuery = useQuery({
    queryKey: ["base", "perms", "tree"],
    queryFn: accessControlApi.listAssignablePermissions,
    enabled: dialog.open,
  })

  const assignedQuery = useQuery({
    queryKey: ["base", "roles", "perms", dialog.role?.id],
    refetchOnWindowFocus: false,
    queryFn: () => roleApi.getPerms({ role_id: dialog.role!.id }),
    enabled: dialog.open && dialog.role != null,
  })

  const assignMutation = useMutation({
    mutationFn: (permIds: string[]) =>
      roleApi.assignPerms({ role_id: dialog.role!.id, perm_ids: permIds }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["base", "roles", "perms", dialog.role?.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["base", "roles", "menus", dialog.role?.id],
        }),
        invalidateHeaderSharedQueries(queryClient),
      ])
      toast.success(t("roles.assignPerms.toast.success"))
      setDialog(DEFAULT_STATE)
    },
  })

  const openAssignPerms = useCallback((role: RoleData) => {
    setDialog({ open: true, role })
  }, [])

  const closeAssignPerms = useCallback(() => {
    setDialog(DEFAULT_STATE)
  }, [])

  return {
    assignPermsDialog: {
      open: dialog.open,
      role: dialog.role,
      perms: permsQuery.data?.items ?? [],
      assignedIds: assignedQuery.data?.items ?? [],
      requiredBy: assignedQuery.data?.required_by ?? {},
      isLoading: permsQuery.isPending || assignedQuery.isPending,
      loadFailed: permsQuery.isError || assignedQuery.isError,
      isSaving: assignMutation.isPending,
      onOpen: openAssignPerms,
      onClose: closeAssignPerms,
      onSave: assignMutation.mutate,
    },
  }
}
