"use client"

import { gridColumnDefaults } from "@/shared/ui/loading-skeletons"
import { useMemo } from "react"

import { createPermColumns } from "@/features/permission-management/ui/perms-page-columns"
import { PermsDetailPanel } from "@/features/permission-management/ui/perms-detail-panel"
import { PermsPageHeader } from "@/features/permission-management/ui/perms-page-header"
import { PermsTreeSidebar } from "@/features/permission-management/ui/perms-tree-sidebar"
import type { PermTreeNode } from "@/features/permission-management/lib/permission.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { PermData } from "@/features/permission-management/api/permission.contracts"
import { dataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { useTable } from "@tanstack/react-table"

interface PermsPageViewProps {
  permissions: {
    canCreateRoot: boolean
    canAddChild: boolean
    canEdit: boolean
    canDelete: (perm: PermData) => boolean
    hasAnyNodeAction: boolean
  }
  treeSearch: string
  tree: PermTreeNode[]
  selectedNodeId: string | null
  selectedNode: PermTreeNode | null
  breadcrumb: PermTreeNode[]
  children: PermData[]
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
  onOpenEdit: (perm: PermData) => void
  onOpenCopy: (perm: PermData) => void
  onDelete: (perm: PermData) => void
}

export function PermsPageView({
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
}: PermsPageViewProps) {
  const { t } = useI18n()
  const columns = useMemo(
    () =>
        createPermColumns({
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
      <PermsPageHeader
        canCreateRoot={permissions.canCreateRoot}
        isFetching={isFetching}
        onRefresh={onRefresh}
        onOpenCreateRoot={onOpenCreateRoot}
      />

      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <PermsTreeSidebar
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

        <PermsDetailPanel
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
