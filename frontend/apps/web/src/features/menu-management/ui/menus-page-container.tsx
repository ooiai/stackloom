"use client"

import { gridColumnDefaults } from "@/shared/ui/loading-skeletons"
import { useMemo } from "react"

import { createMenuColumns } from "@/features/menu-management/ui/menus-page-columns"
import { MenusDetailPanel } from "@/features/menu-management/ui/menus-detail-panel"
import { MenusPageHeader } from "@/features/menu-management/ui/menus-page-header"
import { MenusTreeSidebar } from "@/features/menu-management/ui/menus-tree-sidebar"
import type { MenuTreeNode } from "@/features/menu-management/lib/menu.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { MenuData } from "@/features/menu-management/api/menu.contracts"
import { dataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { useTable } from "@tanstack/react-table"

interface MenusPageViewProps {
  permissions: {
    canCreateRoot: boolean
    canAddChild: boolean
    canEdit: boolean
    canDelete: (menu: MenuData) => boolean
    hasAnyNodeAction: boolean
  }
  treeSearch: string
  tree: MenuTreeNode[]
  selectedNodeId: string | null
  selectedNode: MenuTreeNode | null
  breadcrumb: MenuTreeNode[]
  children: MenuData[]
  expandedIds: Set<string>
  isGridLoading: boolean
  isFetching: boolean
  isInitialLoading: boolean
  onTreeSearchChange: (value: string) => void
  onToggleExpand: (id: string) => void
  onSelectNode: (id: string | null) => void
  onRefresh: () => void
  onOpenCreateRoot: () => void
  onOpenAddChild: (parentId: string) => void
  onOpenEdit: (menu: MenuData) => void
  onOpenCopy: (menu: MenuData) => void
  onDelete: (menu: MenuData) => void
}

export function MenusPageView({
  permissions,
  treeSearch,
  tree,
  selectedNodeId,
  selectedNode,
  breadcrumb,
  children,
  expandedIds,
  isGridLoading,
  isFetching,
  isInitialLoading,
  onTreeSearchChange,
  onToggleExpand,
  onSelectNode,
  onRefresh,
  onOpenCreateRoot,
  onOpenAddChild,
  onOpenEdit,
  onOpenCopy,
  onDelete,
}: MenusPageViewProps) {
  const { t } = useI18n()
  const columns = useMemo(
    () =>
        createMenuColumns({
          permissions,
          t,
        tree,
        onSelectNode,
        onOpenAddChild,
        onOpenEdit,
        onOpenCopy,
        onDelete,
      }),
    [onDelete, onOpenAddChild, onOpenCopy, onOpenEdit, onSelectNode, permissions, t, tree]
  )

  const table = useTable({
    features: dataGridFeatures,
    defaultColumn: gridColumnDefaults,
    manualPagination: true,
    columns,
    data: children,
    getRowId: (row) => row.id,
  })

  return (
    <div className="w-full space-y-5 self-start">
      <MenusPageHeader
        canCreateRoot={permissions.canCreateRoot}
        isFetching={isFetching}
        onRefresh={onRefresh}
        onOpenCreateRoot={onOpenCreateRoot}
      />

      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <MenusTreeSidebar
          permissions={permissions}
          treeSearch={treeSearch}
          tree={tree}
          selectedNodeId={selectedNodeId}
          expandedIds={expandedIds}
          isInitialLoading={isInitialLoading}
          onTreeSearchChange={onTreeSearchChange}
          onToggleExpand={onToggleExpand}
          onSelectNode={onSelectNode}
          onOpenCreateRoot={onOpenCreateRoot}
          onOpenAddChild={onOpenAddChild}
          onOpenEdit={onOpenEdit}
          onDelete={onDelete}
        />

        <MenusDetailPanel
          permissions={permissions}
          selectedNode={selectedNode}
          breadcrumb={breadcrumb}
          childItems={children}
          table={table}
          isGridLoading={isGridLoading}
          onSelectNode={onSelectNode}
          onOpenEdit={onOpenEdit}
          onOpenAddChild={onOpenAddChild}
        />
      </div>
    </div>
  )
}
