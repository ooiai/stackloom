"use client"

import { gridColumnDefaults } from "@/shared/ui/loading-skeletons"
import { useMemo } from "react"

import { createRoleColumns } from "@/features/role-management/ui/roles-page-columns"
import { RolesDetailPanel } from "@/features/role-management/ui/roles-detail-panel"
import { RolesPageHeader } from "@/features/role-management/ui/roles-page-header"
import { RolesTreeSidebar } from "@/features/role-management/ui/roles-tree-sidebar"
import type { RoleTreeNode } from "@/features/role-management/lib/role.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { RoleData } from "@/features/role-management/api/role.contracts"
import { dataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { useTable } from "@tanstack/react-table"

interface RolesPageViewProps {
  permissions: {
    canCreateRoot: boolean
    canAddChild: boolean
    canEdit: boolean
    canAssignMenus: boolean
    canAssignPerms: boolean
    canDelete: (role: RoleData) => boolean
    hasAnyNodeAction: boolean
  }
  treeSearch: string
  tree: RoleTreeNode[]
  selectedNodeId: string | null
  selectedNode: RoleTreeNode | null
  breadcrumb: RoleTreeNode[]
  children: RoleData[]
  expandedIds: Set<string>
  isGridLoading: boolean
  isFetching: boolean
  isInitialLoading: boolean
  showNonBuiltin: boolean
  onToggleShowNonBuiltin: () => void
  onTreeSearchChange: (value: string) => void
  onToggleExpand: (id: string) => void
  onSelectNode: (id: string | null) => void
  onRefresh: () => void
  onOpenCreateRoot: () => void
  onOpenAddChild: (parentId: string) => void
  onOpenEdit: (role: RoleData) => void
  onDelete: (role: RoleData) => void
  onOpenAssignMenus: (role: RoleData) => void
  onOpenAssignPerms: (role: RoleData) => void
}

export function RolesPageView({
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
  showNonBuiltin,
  onToggleShowNonBuiltin,
  onTreeSearchChange,
  onToggleExpand,
  onSelectNode,
  onRefresh,
  onOpenCreateRoot,
  onOpenAddChild,
  onOpenEdit,
  onDelete,
  onOpenAssignMenus,
  onOpenAssignPerms,
}: RolesPageViewProps) {
  const { t } = useI18n()
  const columns = useMemo(
    () =>
        createRoleColumns({
          permissions,
          t,
          tree,
        onSelectNode,
        onOpenAddChild,
        onOpenEdit,
        onDelete,
        onOpenAssignMenus,
        onOpenAssignPerms,
      }),
    [
      permissions,
      t,
      tree,
      onSelectNode,
      onOpenAddChild,
      onOpenEdit,
      onDelete,
      onOpenAssignMenus,
      onOpenAssignPerms,
    ]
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
      <RolesPageHeader
        canCreateRoot={permissions.canCreateRoot}
        isFetching={isFetching}
        showNonBuiltin={showNonBuiltin}
        onRefresh={onRefresh}
        onOpenCreateRoot={onOpenCreateRoot}
        onToggleShowNonBuiltin={onToggleShowNonBuiltin}
      />

      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <RolesTreeSidebar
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
          onOpenAssignMenus={onOpenAssignMenus}
          onOpenAssignPerms={onOpenAssignPerms}
        />

        <RolesDetailPanel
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
