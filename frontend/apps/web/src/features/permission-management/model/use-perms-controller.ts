"use client"

import { useCallback, useMemo, useState } from "react"

import {
  buildCreatePermParam,
  buildPermBreadcrumb,
  buildUpdatePermParam,
  collectPermSubtreeIds,
  filterPermTree,
  findPermNode,
  PERM_ACTION_PERMS,
} from "@/features/permission-management/lib/permission.helpers"
import { invalidateHeaderSharedQueries, usePermissionAccess } from "@/entities/account"
import { useAlertDialog } from "@/shared/ui/alert-dialog-provider"
import { useI18n } from "@/shared/i18n/provider"
import { permApi } from "@/features/permission-management/api/permission.api"
import type {
  DeletePermParam,
  PermData,
  PermFormValues,
  PermMutateMode,
} from "@/features/permission-management/api/permission.contracts"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useRouteSearchDraft, useRouteSearchState } from "@/shared/routing/use-route-search-state"
import { toast } from "sonner"
import { nodeSearch, treeSearchCodec } from "@/shared/routing/tree-search"

interface PermSheetState {
  mode: PermMutateMode
  open: boolean
  perm: PermData | null
  parent: PermData | null
}

const EMPTY_MENUS: PermData[] = []
const DEFAULT_SHEET_STATE: PermSheetState = {
  mode: "create",
  open: false,
  perm: null,
  parent: null,
}

export function usePermsController() {
  const { t } = useI18n()
  const dialog = useAlertDialog()
  const queryClient = useQueryClient()
  const { hasPerm, guardPerm } = usePermissionAccess()

  const [rawSelectedNodeId, setRawSelectedNodeId] = useRouteSearchState(nodeSearch)
  const [treeSearch, setTreeSearch] = useRouteSearchDraft(treeSearchCodec)
  const [manualExpandedIds, setManualExpandedIds] = useState<Set<string>>(
    new Set()
  )
  const [sheet, setSheet] = useState<PermSheetState>(DEFAULT_SHEET_STATE)

  const treeQuery = useQuery({
    queryKey: ["base", "perms", "tree", treeSearch.trim()],
    queryFn: () =>
      permApi.tree({
        keyword: treeSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
  })

  const tree = useMemo(
    () => treeQuery.data?.items ?? [],
    [treeQuery.data?.items]
  )
  const parentTreeQuery = useQuery({
    queryKey: ["base", "perms", "tree", "picker"],
    queryFn: () => permApi.tree({}),
    enabled: sheet.open,
  })
  const selectedNode = useMemo(
    () => (rawSelectedNodeId ? findPermNode(tree, rawSelectedNodeId) : null),
    [rawSelectedNodeId, tree]
  )
  const selectedNodeId = selectedNode?.id ?? null
  const breadcrumb = useMemo(
    () =>
      selectedNodeId ? (buildPermBreadcrumb(tree, selectedNodeId) ?? []) : [],
    [selectedNodeId, tree]
  )

  const childrenQuery = useQuery({
    queryKey: ["base", "perms", "children", selectedNodeId],
    queryFn: () =>
      permApi.children({
        parent_id: selectedNodeId,
      }),
    enabled: selectedNodeId !== null,
  })

  const children = useMemo(
    () => childrenQuery.data?.items ?? EMPTY_MENUS,
    [childrenQuery.data?.items]
  )
  const parentTree = useMemo(() => {
    if (!sheet.open) {
      return []
    }

    if (sheet.mode !== "update" || !sheet.perm) {
      return parentTreeQuery.data?.items ?? []
    }

    const excludedIds = collectPermSubtreeIds(
      findPermNode(parentTreeQuery.data?.items ?? [], sheet.perm.id)
    )
    if (excludedIds.size === 0) {
      excludedIds.add(sheet.perm.id)
    }

    return filterPermTree(parentTreeQuery.data?.items ?? [], excludedIds)
  }, [parentTreeQuery.data?.items, sheet.mode, sheet.open, sheet.perm])


  const createMutation = useMutation({
    mutationFn: async (values: PermFormValues) => {
      await permApi.create(buildCreatePermParam(values, t))
    },
    onSuccess: async (_, values) => {
      await queryClient.invalidateQueries({ queryKey: ["base", "perms"] })
      setRawSelectedNodeId(values.parent_id ?? null)
      toast.success(t("perms.toast.created"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({
      perm,
      values,
    }: {
      perm: PermData
      values: PermFormValues
    }) => {
      await permApi.update(buildUpdatePermParam(perm.id, values, t))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "perms"] })
      toast.success(t("perms.toast.updated"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const previewDeletion = useMutation({ mutationFn: permApi.previewRemoval })
  const deleteMutation = useMutation({
    mutationFn: ({ target, confirmation }: { target: DeletePermParam; confirmation: string }) =>
      permApi.remove(target, confirmation),
    onSuccess: async (_, { target }) => {
      const id = "id" in target ? target.id : target.ids[0]
      const node = findPermNode(tree, id)
      if (node && selectedNodeId && findPermNode([node], selectedNodeId)) {
        setRawSelectedNodeId(node.parent_id)
      }
      void queryClient.invalidateQueries({ queryKey: ["base", "roles"] })
      void queryClient.invalidateQueries({ queryKey: ["base", "menus", "permissions"] })
      void invalidateHeaderSharedQueries(queryClient)
      await queryClient.invalidateQueries({ queryKey: ["base", "perms"] })
      toast.success(t("perms.toast.deleted"))
    },
  })

  const getDeletePermCode = useCallback(
    (perm: PermData) => {
      const treeNode = findPermNode(tree, perm.id)
      const hasChildren = (treeNode?.children.length ?? 0) > 0
      return hasChildren
        ? PERM_ACTION_PERMS.removeCascade
        : PERM_ACTION_PERMS.remove
    },
    [tree]
  )

  const openCreateRoot = useCallback(() => {
    if (!guardPerm(PERM_ACTION_PERMS.create, { source: "perms.createRoot.open" })) {
      return
    }

    setSheet({
      mode: "create",
      open: true,
      perm: null,
      parent: null,
    })
  }, [guardPerm])

  const openAddChild = useCallback(
    (parentId: string) => {
      if (!guardPerm(PERM_ACTION_PERMS.create, { source: "perms.addChild.open" })) {
        return
      }

      const parentNode =
        findPermNode(tree, parentId) ??
        (selectedNode?.id === parentId ? selectedNode : null)
      if (!parentNode) {
        return
      }

      setManualExpandedIds((prev) => {
        const next = new Set(prev)
        next.add(parentId)
        return next
      })
      setRawSelectedNodeId(parentId)
      setSheet({
        mode: "create",
        open: true,
        perm: null,
        parent: parentNode,
      })
    },
    [guardPerm, selectedNode, tree, setRawSelectedNodeId]
  )

  const openEdit = useCallback(
    (perm: PermData) => {
      if (!guardPerm(PERM_ACTION_PERMS.update, { source: "perms.update.open" })) {
        return
      }

      setSheet({
        mode: "update",
        open: true,
        perm,
        parent:
          (perm.parent_id ? findPermNode(tree, perm.parent_id) : null) ??
          (selectedNode?.id === perm.parent_id ? selectedNode : null),
      })
    },
    [guardPerm, selectedNode, tree]
  )

  const openCopy = useCallback(
    (perm: PermData) => {
      if (!guardPerm(PERM_ACTION_PERMS.create, { source: "perms.copy.open" })) {
        return
      }

      setSheet({
        mode: "copy",
        open: true,
        perm,
        parent:
          (perm.parent_id ? findPermNode(tree, perm.parent_id) : null) ??
          (selectedNode?.id === perm.parent_id ? selectedNode : null),
      })
    },
    [guardPerm, selectedNode, tree]
  )

  const closeSheet = useCallback(() => {
    setSheet(DEFAULT_SHEET_STATE)
  }, [])

  const submitSheet = useCallback(
    async (values: PermFormValues) => {
      if (sheet.mode === "create" || sheet.mode === "copy") {
        if (
          !guardPerm(PERM_ACTION_PERMS.create, {
            source: "perms.create.submit",
          })
        ) {
          return
        }

        await createMutation.mutateAsync(values)
        return
      }

      if (!sheet.perm) {
        return
      }

      if (
        !guardPerm(PERM_ACTION_PERMS.update, {
          source: "perms.update.submit",
        })
      ) {
        return
      }

      await updateMutation.mutateAsync({
        perm: sheet.perm,
        values,
      })
    },
    [createMutation, guardPerm, sheet.perm, sheet.mode, updateMutation]
  )

  const toggleExpand = useCallback((id: string) => {
    setManualExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const removePerm = useCallback(
    (perm: PermData) => {
      const deletePermCode = getDeletePermCode(perm)
      if (!guardPerm(deletePermCode, { source: "perms.remove.confirm" })) {
        return
      }

      const cascade = deletePermCode === PERM_ACTION_PERMS.removeCascade
      const target = cascade ? { id: perm.id } : { ids: [perm.id] }
      previewDeletion.mutate(target, {
        onSuccess: ({ permissions, menus, required_menus, roles, removed, confirmation }) => {
          const impact = { name: perm.name, permissions, menus, roles, removed }
          const description = cascade
            ? t("perms.dialog.deleteBranchDescription", impact)
            : t("perms.dialog.deleteLeafDescription", impact)
          dialog.show({
            variant: "destructive",
            title: t("perms.dialog.deleteTitle"),
            description: required_menus > 0
              ? description + " " + t("perms.dialog.requiredWarning", { count: required_menus })
              : description,
            confirmText: t("common.actions.delete"),
            cancelText: t("common.actions.cancel"),
            autoCloseOnConfirm: true,
            onConfirm: () => deleteMutation.mutateAsync({ target, confirmation }),
          })
        },
      })
    },
    [deleteMutation, dialog, getDeletePermCode, guardPerm, previewDeletion, t]
  )

  const canDeletePerm = useCallback(
    (perm: PermData) => hasPerm(getDeletePermCode(perm)),
    [getDeletePermCode, hasPerm]
  )

  const permissions = useMemo(
    () => ({
      canCreateRoot: hasPerm(PERM_ACTION_PERMS.create),
      canAddChild: hasPerm(PERM_ACTION_PERMS.create),
      canEdit: hasPerm(PERM_ACTION_PERMS.update),
      canDeleteLeaf: hasPerm(PERM_ACTION_PERMS.remove),
      canDeleteBranch: hasPerm(PERM_ACTION_PERMS.removeCascade),
      canDelete: canDeletePerm,
      hasAnyNodeAction:
        hasPerm(PERM_ACTION_PERMS.create) ||
        hasPerm(PERM_ACTION_PERMS.update) ||
        hasPerm(PERM_ACTION_PERMS.remove) ||
        hasPerm(PERM_ACTION_PERMS.removeCascade),
    }),
    [canDeletePerm, hasPerm]
  )

  return {
    view: {
      permissions,
      treeSearch,
      tree,
      selectedNodeId,
      selectedNode,
      breadcrumb,
      children,
      expandedIds: new Set(manualExpandedIds),
      isGridLoading: treeQuery.isLoading || childrenQuery.isLoading,
      isFetching: treeQuery.isFetching || childrenQuery.isFetching,
      isInitialLoading: treeQuery.isLoading,
      onTreeSearchChange: setTreeSearch,
      onToggleExpand: toggleExpand,
      onSelectNode: setRawSelectedNodeId,
      onRefresh: () => {
        void treeQuery.refetch()
        if (selectedNodeId) {
          void childrenQuery.refetch()
        }
      },
      onOpenCreateRoot: openCreateRoot,
      onOpenAddChild: openAddChild,
      onOpenEdit: openEdit,
      onOpenCopy: openCopy,
      onDelete: removePerm,
    },
    sheet: {
      ...sheet,
      parentTree,
      isParentTreeLoading: parentTreeQuery.isLoading,
      isSubmitting:
        createMutation.isPending ||
        updateMutation.isPending ||
        previewDeletion.isPending ||
        deleteMutation.isPending,
      onClose: closeSheet,
      onSubmit: submitSheet,
    },
  }
}
