"use client"

import { gridColumnDefaults } from "@/shared/ui/loading-skeletons"
import { useMemo } from "react"

import { createDictColumns } from "@/features/dictionary-management/ui/dicts-page-columns"
import { DictsDetailPanel } from "@/features/dictionary-management/ui/dicts-detail-panel"
import { DictsPageHeader } from "@/features/dictionary-management/ui/dicts-page-header"
import { DictsTreeSidebar } from "@/features/dictionary-management/ui/dicts-tree-sidebar"
import type { DictTreeNode } from "@/features/dictionary-management/lib/dictionary.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { DictData } from "@/features/dictionary-management/api/dictionary.contracts"
import { dataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { useTable } from "@tanstack/react-table"

interface DictsPageViewProps {
  permissions: {
    canCreateRoot: boolean
    canAddChild: boolean
    canEdit: boolean
    canDelete: (dict: DictData) => boolean
    hasAnyNodeAction: boolean
  }
  treeSearch: string
  tree: DictTreeNode[]
  selectedNodeId: string | null
  selectedNode: DictTreeNode | null
  breadcrumb: DictTreeNode[]
  children: DictData[]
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
  onOpenEdit: (dict: DictData) => void
  onDelete: (dict: DictData) => void
}

export function DictsPageView({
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
  onDelete,
}: DictsPageViewProps) {
  const { t } = useI18n()
  const columns = useMemo(
    () =>
        createDictColumns({
          permissions,
          t,
        tree,
        onSelectNode,
        onOpenAddChild,
        onOpenEdit,
        onDelete,
      }),
    [onDelete, onOpenAddChild, onOpenEdit, onSelectNode, permissions, t, tree]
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
      <DictsPageHeader
        canCreateRoot={permissions.canCreateRoot}
        isFetching={isFetching}
        onRefresh={onRefresh}
        onOpenCreateRoot={onOpenCreateRoot}
      />

      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <DictsTreeSidebar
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

        <DictsDetailPanel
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
