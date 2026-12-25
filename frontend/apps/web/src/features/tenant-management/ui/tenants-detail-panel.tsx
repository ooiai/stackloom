"use client"

import { useDirectoryUser } from "@/entities/account"
import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { DetailMetaItem } from "@ooiai/stackloom-ui/components/topui/detail-meta-item"
import { EntityEmptyState } from "@ooiai/stackloom-ui/components/topui/entity-empty-state"
import { TenantStatusBadge } from "@/features/tenant-management/ui/tenant-status-badge"
import { DataGrid, DataGridContainer, type DataGridTableInstance } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { DataGridTable } from "@ooiai/stackloom-ui/components/reui/data-grid-table"
import { ScrollArea, ScrollBar } from "@ooiai/stackloom-ui/components/reui/scroll-area"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { cn } from "@ooiai/stackloom-ui/lib/cn"
import { useI18n } from "@/shared/i18n/provider"
import type { TenantData } from "@/features/tenant-management/api/tenant.contracts"
import {
  Building2Icon,
  ChevronRightIcon,
  Edit3Icon,
  FolderOpenIcon,
  HomeIcon,
  PlusIcon,
} from "lucide-react"

interface TenantsDetailPanelProps {
  permissions: {
    canAddChild: boolean
    canEdit: boolean
  }
  selectedNode: TenantData | null
  breadcrumb: TenantData[]
  childItems: TenantData[]
  table: DataGridTableInstance<TenantData>
  isGridLoading: boolean
  onSelectNode: (id: string | null) => void
  onOpenEdit: (tenant: TenantData) => void
  onOpenAddChild: (parentId: string) => void
}

export function TenantsDetailPanel({
  permissions,
  selectedNode,
  breadcrumb,
  childItems,
  table,
  isGridLoading,
  onSelectNode,
  onOpenEdit,
  onOpenAddChild,
}: TenantsDetailPanelProps) {
  const { t } = useI18n()
  const owner = useDirectoryUser(selectedNode?.owner_user_id)

  if (!selectedNode && isGridLoading) return <ListSkeleton />
  if (!selectedNode) {
    return (
      <div className="flex min-h-140 items-center justify-center rounded-lg border border-dashed border-border/70 bg-background">
        <EntityEmptyState
          title={t("tenants.detail.emptyTitle")}
          description={t("tenants.detail.emptyDescription")}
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
                {selectedNode.has_children ? (
                  <FolderOpenIcon className="size-5 text-primary" />
                ) : (
                  <Building2Icon className="size-4 text-primary" />
                )}
                <h3 className="text-base font-semibold text-foreground">
                  {selectedNode.name}
                </h3>
              </div>
              <code className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                {selectedNode.slug}
              </code>
              <TenantStatusBadge status={selectedNode.status} />
            </div>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
              <DetailMetaItem
                label={t("tenants.detail.slug")}
                value={selectedNode.slug}
              />
              <DetailMetaItem
                label={t("tenants.detail.planCode")}
                value={selectedNode.plan_code || t("common.misc.none")}
              />
              <DetailMetaItem
                label={t("tenants.detail.owner")}
                value={owner.label || t("common.misc.none")}
              />
              <DetailMetaItem
                label={t("tenants.detail.expiredAt")}
                value={selectedNode.expired_at || t("common.misc.none")}
              />
            </div>
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
              {selectedNode.description || t("tenants.detail.noDescription")}
            </p>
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

      <DataGrid
        table={table}
        recordCount={childItems.length}
        isLoading={isGridLoading}
        loadingMode="skeleton"
        emptyMessage={
          <EntityEmptyState
            title={t("tenants.detail.emptyChildrenTitle")}
            description={t("tenants.detail.emptyChildrenDescription")}
          />
        }
        tableLayout={{ columnsMovable: false }}
      >
        <div className="w-full space-y-2.5" aria-busy={isGridLoading}>
          <div className="px-1">
            <h4 className="text-sm font-semibold text-foreground">
              {t("tenants.detail.directChildrenTitle")}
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
