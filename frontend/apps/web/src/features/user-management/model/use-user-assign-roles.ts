"use client"

import { useCallback, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  invalidateHeaderSharedQueries,
  usePermissionAccess,
} from "@/entities/account"
import type { TenantData } from "@/entities/tenant"
import { useI18n } from "@/shared/i18n/provider"
import { userApi } from "../api/user.api"
import type { UserData } from "../api/user.contracts"

export type RoleTenant = Pick<TenantData, "id" | "name">

export function useUserAssignRoles() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { user: operator } = usePermissionAccess()
  const [user, setUser] = useState<UserData | null>(null)
  const [selected, setSelected] = useState<RoleTenant | null>(null)
  const tenant =
    operator &&
    (selected ?? {
      id: operator.tenant_id,
      name: operator.tenant_name,
    })
  const crossTenant = !!tenant && tenant.id !== operator?.tenant_id
  const rolesQuery = useQuery({
    queryKey: [
      "base",
      "users",
      "roles",
      user?.id,
      tenant?.id,
      operator?.tenant_id,
      operator?.id,
    ],
    enabled: !!user && !!tenant,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: () =>
      userApi.getRoles({
        user_id: user!.id,
        tenant_id: tenant!.id,
        session_tenant_id: operator!.tenant_id,
      }),
  })
  const close = useCallback(() => {
    setUser(null)
    setSelected(null)
  }, [])

  const assignMutation = useMutation({
    mutationFn: userApi.assignRoles,
    onSuccess: async (_, params) => {
      close()
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [
            "base",
            "users",
            "roles",
            params.user_id,
            params.tenant_id,
          ],
        }),
        queryClient.invalidateQueries({ queryKey: ["web", "members"] }),
        invalidateHeaderSharedQueries(queryClient),
      ])
      toast.success(t("users.assignRoles.toast.success"))
    },
  })
  const data = rolesQuery.data
  return {
    assignRolesDialog: {
      open: !!user,
      user,
      tenant,
      onTenantChange:
        data?.can_select_tenant || crossTenant ? setSelected : undefined,
      roles: data?.items ?? [],
      crossTenant,
      isLoading: rolesQuery.isPending || rolesQuery.isFetching,
      loadFailed: rolesQuery.isError,
      needsMembership: data?.membership_status === null,
      membershipStatus: data?.membership_status,
      isSaving: assignMutation.isPending,
      onOpen: setUser,
      onClose: close,
      onSave: assignMutation.mutate,
    },
  }
}
