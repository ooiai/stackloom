"use client"

import { MenuPermissions } from "./menu-permissions"
import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { DetailMetaItem } from "@ooiai/stackloom-ui/components/topui/detail-meta-item"
import { EntityEmptyState } from "@ooiai/stackloom-ui/components/topui/entity-empty-state"
import { getMenuTypeMeta } from "@/features/menu-management/lib/menu.helpers"
import { MenuStatusBadge } from "@/features/menu-management/ui/menu-status-badge"
import type { MenuTreeNode } from "@/features/menu-management/lib/menu.helpers"
import { DataGrid, DataGridContainer, type DataGridTableInstance } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { DataGridTable } from "@ooiai/stackloom-ui/components/reui/data-grid-table"
import { ScrollArea, ScrollBar } from "@ooiai/stackloom-ui/components/reui/scroll-area"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { cn } from "@ooiai/stackloom-ui/lib/cn"
import { useI18n } from "@/shared/i18n/provider"
import type { MenuData } from "@/features/menu-management/api/menu.contracts"
import {
  ChevronRightIcon,
  Edit3Icon,
  FolderOpenIcon,
  HomeIcon,
  PlusIcon,
  SquareMenuIcon,
} from "lucide-react"

interface MenusDetailPanelProps {
  permissions: {
    canAddChild: boolean
    canEdit: boolean
  }
  selectedNode: MenuTreeNode | null
  breadcrumb: MenuTreeNode[]
  childItems: MenuData[]
  table: DataGridTableInstance<MenuData>
  isGridLoading: boolean
  onSelectNode: (id: string | null) => void
  onOpenEdit: (menu: MenuData) => void
  onOpenAddChild: (parentId: string) => void
}

export function MenusDetailPanel({
  permissions,
  selectedNode,
  breadcrumb,
  childItems,
  table,
  isGridLoading,
  onSelectNode,
  onOpenEdit,
  onOpenAddChild,
}: MenusDetailPanelProps) {
  const { t } = useI18n()
  const menuTypeMeta = selectedNode
    ? getMenuTypeMeta(selectedNode.menu_type, t)
    : null

  if (!selectedNode && isGridLoading) return <ListSkeleton />
  if (!selectedNode) {
    return (
      <div className="flex min-h-140 items-center justify-center rounded-lg border border-dashed border-border/70 bg-background">
        <EntityEmptyState
          title={t("menus.detail.emptyTitle")}
          description={t("menus.detail.emptyDescription")}
        />
      </div>
    )
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-auto rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => onSelectNode(null)}
        >
          <HomeIcon className="size-3.5" />
          {t("common.misc.rootDirectory")}
        </Button>
        {breadcrumb.map((item, index) => (
          <div key={item.id} className="flex items-center gap-1">
            <ChevronRightIcon className="size-3.5 text-muted-foreground/60" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn(
                "h-auto rounded-md px-1.5 py-1 text-sm transition hover:text-foreground",
                index === breadcrumb.length - 1 && "font-medium text-foreground"
              )}
              onClick={() => onSelectNode(item.id)}
            >
              {item.name}
            </Button>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-background px-4 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                {selectedNode.children.length > 0 ? (
                  <FolderOpenIcon className="size-5 text-primary" />
                ) : (
                  <SquareMenuIcon className="size-4 text-primary" />
                )}
                <h3 className="text-base font-semibold text-foreground">
                  {selectedNode.name}
                </h3>
              </div>
              <code className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                {selectedNode.code}
              </code>
              <MenuStatusBadge status={selectedNode.status} />
            </div>

            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
              <DetailMetaItem
                label={t("menus.detail.path")}
                value={selectedNode.path || t("common.misc.none")}
              />
              <DetailMetaItem
                label={t("menus.detail.component")}
                value={selectedNode.component || t("common.misc.none")}
              />
              <DetailMetaItem
                label={t("menus.detail.type")}
                value={menuTypeMeta?.label ?? t("common.misc.none")}
              />
              <DetailMetaItem
                label={t("menus.detail.sort")}
                value={String(selectedNode.sort)}
              />
            </div>

            {selectedNode.description ? (
              <p className="text-sm text-muted-foreground">
                {selectedNode.description}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{t("menus.detail.visible")}：</span>
              <span>
                {selectedNode.visible
                  ? t("menus.detail.visibleOn")
                  : t("menus.detail.visibleOff")}
              </span>
              <span className="text-border">/</span>
              <span>{t("menus.detail.keepAlive")}：</span>
              <span>
                {selectedNode.keep_alive
                  ? t("menus.detail.keepAliveOn")
                  : t("menus.detail.keepAliveOff")}
              </span>
            </div>
          </div>

          {permissions.canEdit || permissions.canAddChild ? (
            <div className="flex items-center gap-2">
              {permissions.canEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenEdit(selectedNode)}
                >
                  <Edit3Icon />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              {permissions.canAddChild ? (
                <Button size="sm" onClick={() => onOpenAddChild(selectedNode.id)}>
                  <PlusIcon />
                  {t("common.actions.addChild")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {selectedNode.menu_type === 2 && selectedNode.tenant_id == null && selectedNode.status === 1 ? (
        <MenuPermissions key={selectedNode.id} menu={selectedNode} />
      ) : null}

      <DataGrid
        table={table}
        recordCount={childItems.length}
        isLoading={isGridLoading}
        loadingMode="skeleton"
        emptyMessage={
          <EntityEmptyState
            title={t("menus.detail.emptyChildrenTitle")}
            description={t("menus.detail.emptyChildrenDescription")}
          />
        }
        tableLayout={{ columnsMovable: false }}
      >
        <div className="w-full space-y-2.5" aria-busy={isGridLoading}>
          <div className="px-1">
            <h4 className="text-sm font-semibold text-foreground">
              {t("menus.detail.directChildrenTitle")}
            </h4>
          </div>
          <DataGridContainer>
            <ScrollArea>
              <DataGridTable />
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </DataGridContainer>
        </div>
      </DataGrid>
    </section>
  )
}
