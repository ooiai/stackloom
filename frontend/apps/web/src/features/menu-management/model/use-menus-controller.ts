"use client"

import { useCallback, useMemo, useState } from "react"

import {
  buildCreateMenuParam,
  buildMenuBreadcrumb,
  buildUpdateMenuParam,
  findMenuNode,
  MENU_ACTION_PERMS,
} from "@/features/menu-management/lib/menu.helpers"
import { invalidateHeaderSharedQueries, usePermissionAccess } from "@/entities/account"
import { useAlertDialog } from "@/shared/ui/alert-dialog-provider"
import { useI18n } from "@/shared/i18n/provider"
import { menuApi } from "@/features/menu-management/api/menu.api"
import type {
  DeleteMenuParam,
  MenuData,
  MenuFormValues,
  MenuMutateMode,
} from "@/features/menu-management/api/menu.contracts"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useRouteSearchDraft, useRouteSearchState } from "@/shared/routing/use-route-search-state"
import { toast } from "sonner"
import { nodeSearch, treeSearchCodec } from "@/shared/routing/tree-search"

interface MenuSheetState {
  mode: MenuMutateMode
  open: boolean
  menu: MenuData | null
  parent: MenuData | null
}

const EMPTY_MENUS: MenuData[] = []
const DEFAULT_SHEET_STATE: MenuSheetState = {
  mode: "create",
  open: false,
  menu: null,
  parent: null,
}

export function useMenusController() {
  const { t } = useI18n()
  const dialog = useAlertDialog()
  const queryClient = useQueryClient()
  const { hasPerm, guardPerm } = usePermissionAccess()

  const [rawSelectedNodeId, setRawSelectedNodeId] = useRouteSearchState(nodeSearch)
  const [treeSearch, setTreeSearch] = useRouteSearchDraft(treeSearchCodec)
  const [manualExpandedIds, setManualExpandedIds] = useState<Set<string>>(
    new Set()
  )
  const [sheet, setSheet] = useState<MenuSheetState>(DEFAULT_SHEET_STATE)

  const treeQuery = useQuery({
    queryKey: ["base", "menus", "tree", treeSearch.trim()],
    queryFn: () =>
      menuApi.tree({
        keyword: treeSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
  })

  const tree = useMemo(
    () => treeQuery.data?.items ?? [],
    [treeQuery.data?.items]
  )
  const selectedNode = useMemo(
    () => (rawSelectedNodeId ? findMenuNode(tree, rawSelectedNodeId) : null),
    [rawSelectedNodeId, tree]
  )
  const selectedNodeId = selectedNode?.id ?? null
  const breadcrumb = useMemo(
    () =>
      selectedNodeId ? (buildMenuBreadcrumb(tree, selectedNodeId) ?? []) : [],
    [selectedNodeId, tree]
  )

  const childrenQuery = useQuery({
    queryKey: ["base", "menus", "children", selectedNodeId],
    queryFn: () =>
      menuApi.children({
        parent_id: selectedNodeId,
      }),
    enabled: selectedNodeId !== null,
  })

  const children = useMemo(
    () => childrenQuery.data?.items ?? EMPTY_MENUS,
    [childrenQuery.data?.items]
  )


  const createMutation = useMutation({
    mutationFn: async (values: MenuFormValues) => {
      await menuApi.create(buildCreateMenuParam(values, t))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "menus"] })
      if (sheet.parent) {
        setRawSelectedNodeId(sheet.parent.id)
      }
      toast.success(t("menus.toast.created"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({
      menu,
      values,
    }: {
      menu: MenuData
      values: MenuFormValues
    }) => {
      await menuApi.update(buildUpdateMenuParam(menu.id, values, t))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["base", "menus"] })
      toast.success(t("menus.toast.updated"))
      setSheet(DEFAULT_SHEET_STATE)
    },
  })

  const previewDeletion = useMutation({ mutationFn: menuApi.previewRemoval })
  const deleteMutation = useMutation({
    mutationFn: ({ target, confirmation }: { target: DeleteMenuParam; confirmation: string }) =>
      menuApi.remove(target, confirmation),
    onSuccess: async (_, { target }) => {
      const id = "id" in target ? target.id : target.ids[0]
      const node = findMenuNode(tree, id)
      if (node && selectedNodeId && findMenuNode([node], selectedNodeId)) {
        setRawSelectedNodeId(node.parent_id)
      }
      void queryClient.invalidateQueries({ queryKey: ["base", "roles"] })
      void invalidateHeaderSharedQueries(queryClient)
      await queryClient.invalidateQueries({ queryKey: ["base", "menus"] })
      toast.success(t("menus.toast.deleted"))
    },
  })

  const getDeletePermCode = useCallback(
    (menu: MenuData) => {
      const treeNode = findMenuNode(tree, menu.id)
      const hasChildren = (treeNode?.children.length ?? 0) > 0
      return hasChildren
        ? MENU_ACTION_PERMS.removeCascade
        : MENU_ACTION_PERMS.remove
    },
    [tree]
  )

  const openCreateRoot = useCallback(() => {
    if (!guardPerm(MENU_ACTION_PERMS.create, { source: "menus.createRoot.open" })) {
      return
    }

    setSheet({
      mode: "create",
      open: true,
      menu: null,
      parent: null,
    })
  }, [guardPerm])

  const openAddChild = useCallback(
    (parentId: string) => {
      if (!guardPerm(MENU_ACTION_PERMS.create, { source: "menus.addChild.open" })) {
        return
      }

      const parentNode =
        findMenuNode(tree, parentId) ??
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
        menu: null,
        parent: parentNode,
      })
    },
    [guardPerm, selectedNode, tree, setRawSelectedNodeId]
  )

  const openEdit = useCallback(
    (menu: MenuData) => {
      if (!guardPerm(MENU_ACTION_PERMS.update, { source: "menus.update.open" })) {
        return
      }

      setSheet({
        mode: "update",
        open: true,
        menu,
        parent:
          (menu.parent_id ? findMenuNode(tree, menu.parent_id) : null) ??
          (selectedNode?.id === menu.parent_id ? selectedNode : null),
      })
    },
    [guardPerm, selectedNode, tree]
  )

  const openCopy = useCallback(
    (menu: MenuData) => {
      if (!guardPerm(MENU_ACTION_PERMS.create, { source: "menus.copy.open" })) {
        return
      }

      setSheet({
        mode: "copy",
        open: true,
        menu,
        parent:
          (menu.parent_id ? findMenuNode(tree, menu.parent_id) : null) ??
          (selectedNode?.id === menu.parent_id ? selectedNode : null),
      })
    },
    [guardPerm, selectedNode, tree]
  )

  const closeSheet = useCallback(() => {
    setSheet(DEFAULT_SHEET_STATE)
  }, [])

  const submitSheet = useCallback(
    async (values: MenuFormValues) => {
      if (sheet.mode === "create" || sheet.mode === "copy") {
        if (
          !guardPerm(MENU_ACTION_PERMS.create, {
            source: "menus.create.submit",
          })
        ) {
          return
        }

        await createMutation.mutateAsync(values)
        return
      }

      if (!sheet.menu) {
        return
      }

      if (
        !guardPerm(MENU_ACTION_PERMS.update, {
          source: "menus.update.submit",
        })
      ) {
        return
      }

      await updateMutation.mutateAsync({
        menu: sheet.menu,
        values,
      })
    },
    [createMutation, guardPerm, sheet.menu, sheet.mode, updateMutation]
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

  const removeMenu = useCallback(
    (menu: MenuData) => {
      const deletePermCode = getDeletePermCode(menu)
      if (!guardPerm(deletePermCode, { source: "menus.remove.confirm" })) {
        return
      }

      const cascade = deletePermCode === MENU_ACTION_PERMS.removeCascade
      const target = cascade ? { id: menu.id } : { ids: [menu.id] }
      previewDeletion.mutate(target, {
        onSuccess: ({ menus, roles, removed, confirmation }) => {
          const impact = { name: menu.name, menus, roles, removed }
          dialog.show({
            variant: "destructive",
            title: t("menus.dialog.deleteTitle"),
            description: cascade
              ? t("menus.dialog.deleteBranchDescription", impact)
              : t("menus.dialog.deleteLeafDescription", impact),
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

  const canDeleteMenu = useCallback(
    (menu: MenuData) => hasPerm(getDeletePermCode(menu)),
    [getDeletePermCode, hasPerm]
  )

  const permissions = useMemo(
    () => ({
      canCreateRoot: hasPerm(MENU_ACTION_PERMS.create),
      canAddChild: hasPerm(MENU_ACTION_PERMS.create),
      canEdit: hasPerm(MENU_ACTION_PERMS.update),
      canDeleteLeaf: hasPerm(MENU_ACTION_PERMS.remove),
      canDeleteBranch: hasPerm(MENU_ACTION_PERMS.removeCascade),
      canDelete: canDeleteMenu,
      hasAnyNodeAction:
        hasPerm(MENU_ACTION_PERMS.create) ||
        hasPerm(MENU_ACTION_PERMS.update) ||
        hasPerm(MENU_ACTION_PERMS.remove) ||
        hasPerm(MENU_ACTION_PERMS.removeCascade),
    }),
    [canDeleteMenu, hasPerm]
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
      onDelete: removeMenu,
    },
    sheet: {
      ...sheet,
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
