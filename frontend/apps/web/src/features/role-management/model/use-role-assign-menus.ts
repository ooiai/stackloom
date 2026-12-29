"use client"

import { useCallback, useState } from "react"

import { invalidateHeaderSharedQueries } from "@/entities/account"
import { useI18n } from "@/shared/i18n/provider"
import { navigationApi } from "@/entities/navigation"
import { roleApi } from "@/features/role-management/api/role.api"
import type {
  AssignRoleMenusParam,
  RoleData,
} from "@/features/role-management/api/role.contracts"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

interface AssignMenusDialogState {
  open: boolean
  role: RoleData | null
}

const DEFAULT_STATE: AssignMenusDialogState = {
  open: false,
  role: null,
}

export function useRoleAssignMenus() {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const [dialog, setDialog] = useState<AssignMenusDialogState>(DEFAULT_STATE)

  const menusQuery = useQuery({
    queryKey: ["base", "menus", "tree"],
    queryFn: navigationApi.listAssignableMenus,
    enabled: dialog.open,
  })

  const assignedQuery = useQuery({
    queryKey: ["base", "roles", "menus", dialog.role?.id],
    refetchOnWindowFocus: false,
    queryFn: () => roleApi.getMenus({ role_id: dialog.role!.id }),
    enabled: dialog.open && dialog.role != null,
  })

  const assignMutation = useMutation({
    mutationFn: (params: AssignRoleMenusParam) => roleApi.assignMenus(params),
    onSuccess: async (_, { role_id }) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["base", "roles", "menus", role_id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["base", "roles", "perms", role_id],
        }),
        invalidateHeaderSharedQueries(queryClient),
      ])
      toast.success(t("roles.assignMenus.toast.success"))
      setDialog(DEFAULT_STATE)
    },
  })

  const openAssignMenus = useCallback((role: RoleData) => {
    setDialog({ open: true, role })
  }, [])

  const closeAssignMenus = useCallback(() => {
    setDialog(DEFAULT_STATE)
  }, [])

  return {
    assignMenusDialog: {
      open: dialog.open,
      role: dialog.role,
      menus: menusQuery.data?.items ?? [],
      actions: assignedQuery.data?.actions,
      assignedIds: assignedQuery.data?.items ?? [],
      isLoading: menusQuery.isPending || assignedQuery.isPending,
      loadFailed: menusQuery.isError || assignedQuery.isError,
      isSaving: assignMutation.isPending,
      onOpen: openAssignMenus,
      onClose: closeAssignMenus,
      onSave: assignMutation.mutate,
    },
  }
}
