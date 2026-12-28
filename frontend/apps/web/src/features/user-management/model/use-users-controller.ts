"use client"

import { useCallback, useMemo, useState } from "react"

import { createFilter, type Filter } from "@ooiai/stackloom-ui/components/reui/filters"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import { usePermissionAccess } from "@/entities/account"
import { buildCreateUserParam, buildUpdateUserParam } from "@/features/user-management/lib/user.helpers"
import { USER_ACTION_PERMS } from "@/features/user-management/lib/user.helpers"
import { useUserAssignRoles } from "./use-user-assign-roles"
import { useAlertDialog } from "@/shared/ui/alert-dialog-provider"
import { useI18n } from "@/shared/i18n/provider"
import { userApi } from "@/features/user-management/api/user.api"
import type {
  PageUserParam,
  UserData,
  UserFormValues,
  UserMutateMode,
  UserStatus,
} from "@/features/user-management/api/user.contracts"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { paginationSearch } from "@/shared/routing/pagination-search"
import { useRouteSearchDraft, useRouteSearchState, type SearchCodec } from "@/shared/routing/use-route-search-state"
import { toast } from "sonner"

interface UsersSheetState {
  mode: UserMutateMode
  open: boolean
  user: UserData | null
}

export type UsersFilterValue = string | number

const DEFAULT_SHEET_STATE: UsersSheetState = {
  mode: "create",
  open: false,
  user: null,
}

function parseStatus(value: string | null): UserStatus | undefined {
  if (value == null || value === "") {
    return undefined
  }

  const parsed = Number(value)
  if (![0, 1, 2].includes(parsed)) {
    return undefined
  }

  return parsed as UserStatus
}

function createFiltersFromSearchParams(searchParams: {
  get: (key: string) => string | null
}) {
  const filters: Filter<UsersFilterValue>[] = []
  const keyword = searchParams.get("keyword")?.trim()
  const status = parseStatus(searchParams.get("status"))

  if (keyword) {
    filters.push(createFilter("keyword", "contains", [keyword]))
  }

  if (typeof status === "number") {
    filters.push(createFilter("status", "is", [status]))
  }

  return filters
}

function getKeywordFilterValue(filters: Filter<UsersFilterValue>[]) {
  const keywordFilter = filters.find((filter) => filter.field === "keyword")
  const candidate = keywordFilter?.values[0]

  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : undefined
}

function getStatusFilterValue(filters: Filter<UsersFilterValue>[]) {
  const statusFilter = filters.find((filter) => filter.field === "status")
  const candidate = statusFilter?.values[0]

  if (typeof candidate === "number" && [0, 1, 2].includes(candidate)) {
    return candidate as UserStatus
  }

  return undefined
}

const filtersSearch: SearchCodec<Filter<UsersFilterValue>[]> = {
  keys: ["keyword","status"],
  read: createFiltersFromSearchParams,
  write: (filters, params) => {
    const keyword = getKeywordFilterValue(filters)
    const status = getStatusFilterValue(filters)

    if (keyword) {
      params.set("keyword", keyword)
    }

    if (typeof status === "number") {
      params.set("status", String(status))
    }
  },
}

export function useUsersController() {
  const { t } = useI18n()
  const dialog = useAlertDialog()
  const queryClient = useQueryClient()
  const { hasPerm, guardPerm, user: operator } = usePermissionAccess()

  const [filters, setFilters] = useRouteSearchDraft(filtersSearch)
  const [pagination, setPagination] = useRouteSearchState(paginationSearch)
  const [sheet, setSheet] = useState<UsersSheetState>(DEFAULT_SHEET_STATE)

  const { assignRolesDialog: rawAssignRolesDialog } = useUserAssignRoles()

  const debouncedFilters = useDebouncedValue(filters, 300)

  const pageParams = useMemo<PageUserParam>(
    () => ({
      keyword: getKeywordFilterValue(debouncedFilters),
      status: getStatusFilterValue(debouncedFilters),
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [debouncedFilters, pagination.pageIndex, pagination.pageSize]
  )


  const usersQuery = useQuery({
    enabled: filters === debouncedFilters,
    queryKey: ["base", "users", pageParams],
    queryFn: () => userApi.page(pageParams),
    placeholderData: keepPreviousData,
  })

  const createMutation = useMutation({
    mutationFn: async (values: UserFormValues) => {
      return userApi.create(await buildCreateUserParam(values, t))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "users"] })
      toast.success(t("users.toast.created"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string
      values: UserFormValues
    }) => {
      return userApi.update(buildUpdateUserParam(id, values, t))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "users"] })
      toast.success(t("users.toast.updated"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const removeMutation = useMutation({
    mutationFn: async (ids: string[]) => userApi.remove(ids),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "users"] })
      toast.success(t("users.toast.deleted"))
    },
  })

  const handleFiltersChange = useCallback(
    (nextFilters: Filter<UsersFilterValue>[]) => {
      setFilters(nextFilters)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    [setFilters, setPagination]
  )

  const clearFilters = useCallback(() => {
    setFilters([])
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [setFilters, setPagination])

  const openCreate = useCallback(() => {
    if (!guardPerm(USER_ACTION_PERMS.create, { source: "users.create.open" })) {
      return
    }

    setSheet({
      mode: "create",
      open: true,
      user: null,
    })
  }, [guardPerm])

  const openEdit = useCallback((user: UserData) => {
    if (!guardPerm(USER_ACTION_PERMS.update, { source: "users.update.open" })) {
      return
    }

    setSheet({
      mode: "update",
      open: true,
      user,
    })
  }, [guardPerm])

  const closeSheet = useCallback(() => {
    setSheet(DEFAULT_SHEET_STATE)
  }, [])

  const submitSheet = useCallback(
    async (values: UserFormValues) => {
      if (sheet.mode === "create") {
        if (
          !guardPerm(USER_ACTION_PERMS.create, {
            source: "users.create.submit",
          })
        ) {
          return
        }

        await createMutation.mutateAsync(values)
        return
      }

      if (!sheet.user) {
        return
      }

      if (
        !guardPerm(USER_ACTION_PERMS.update, {
          source: "users.update.submit",
        })
      ) {
        return
      }

      await updateMutation.mutateAsync({
        id: sheet.user.id,
        values,
      })
    },
    [createMutation, guardPerm, sheet.mode, sheet.user, updateMutation]
  )

  const confirmRemoveUser = useCallback(
    (user: UserData) => {
      if (!guardPerm(USER_ACTION_PERMS.remove, { source: "users.remove.confirm" })) {
        return
      }

      dialog.show({
        variant: "destructive",
        title: t("users.dialog.deleteTitle"),
        description: t("users.dialog.deleteDescription", {
          username: user.username,
        }),
        confirmText: t("common.actions.delete"),
        cancelText: t("common.actions.cancel"),
        autoCloseOnConfirm: true,
        onConfirm: async () => {
          await removeMutation.mutateAsync([user.id])
        },
      })
    },
    [dialog, guardPerm, removeMutation, t]
  )

  const openAssignRoles = useCallback(
    (user: UserData) => {
      if (
        !guardPerm(USER_ACTION_PERMS.assignRoles, {
          source: "users.assignRoles.open",
        })
      ) {
        return
      }

      rawAssignRolesDialog.onOpen(user)
    },
    [guardPerm, rawAssignRolesDialog]
  )

  const saveAssignRoles = useCallback(
    (roleIds: string[]) => {
      if (
        !guardPerm(USER_ACTION_PERMS.assignRoles, {
          source: "users.assignRoles.save",
        })
      ) {
        return
      }

      const { user, tenant, needsMembership, onSave } = rawAssignRolesDialog
      if (!user || !operator || !tenant) return
      const params = { user_id: user.id, tenant_id: tenant.id, session_tenant_id: operator.tenant_id, role_ids: roleIds }
      if (!needsMembership && tenant.id === operator.tenant_id) {
        onSave(params)
        return
      }
      if (!roleIds.length) {
        toast.warning(t(needsMembership ? "users.assignRoles.selectRole" : "users.assignRoles.selectWebRole"))
        return
      }
      dialog.show({
        title: t(needsMembership ? "users.assignRoles.joinTitle" : "users.assignRoles.title"),
        description: t(needsMembership ? "users.assignRoles.joinDescription" : "users.assignRoles.confirmRoles", {
          username: user.username,
          tenant: tenant.name,
        }),
        confirmText: t(needsMembership ? "users.assignRoles.joinConfirm" : "common.actions.save"),
        cancelText: t("common.actions.cancel"),
        autoCloseOnConfirm: true,
        onConfirm: () => onSave(needsMembership ? { ...params, add_to_tenant: true } : params),
      })
    },
    [dialog, guardPerm, operator, rawAssignRolesDialog, t]
  )

  const permissions = useMemo(
    () => ({
      canCreate: hasPerm(USER_ACTION_PERMS.create),
      canEdit: hasPerm(USER_ACTION_PERMS.update),
      canAssignRoles: hasPerm(USER_ACTION_PERMS.assignRoles),
      canDelete: hasPerm(USER_ACTION_PERMS.remove),
      hasAnyRowAction:
        hasPerm(USER_ACTION_PERMS.update) ||
        hasPerm(USER_ACTION_PERMS.assignRoles) ||
        hasPerm(USER_ACTION_PERMS.remove),
    }),
    [hasPerm]
  )

  const assignRolesDialog = useMemo(
    () => ({
      ...rawAssignRolesDialog,
      onOpen: openAssignRoles,
      onSave: saveAssignRoles,
    }),
    [openAssignRoles, rawAssignRolesDialog, saveAssignRoles]
  )

  return {
    view: {
      permissions,
      filters,
      users: usersQuery.data?.items ?? [],
      total: usersQuery.data?.total ?? 0,
      isGridLoading: usersQuery.isLoading || usersQuery.isPlaceholderData,
      isFetching: usersQuery.isFetching,
      pagination,
      onPaginationChange: setPagination,
      onFiltersChange: handleFiltersChange,
      onClearFilters: clearFilters,
      onRefresh: () => {
        void usersQuery.refetch()
      },
      onOpenCreate: openCreate,
      onOpenEdit: openEdit,
      onDelete: confirmRemoveUser,
      onOpenAssignRoles: openAssignRoles,
    },
    sheet: {
      ...sheet,
      isSubmitting: createMutation.isPending || updateMutation.isPending,
      onClose: closeSheet,
      onSubmit: submitSheet,
    },
    assignRolesDialog,
  }
}
