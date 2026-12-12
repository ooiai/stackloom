"use client"

import { gridColumnDefaults } from "@/shared/ui/loading-skeletons"
import { useMemo, useState } from "react"

import { EntityEmptyState } from "@ooiai/stackloom-ui/components/topui/entity-empty-state"
import { ManagementPageHeader } from "@ooiai/stackloom-ui/components/topui/management-page-header"
import { MetricCard } from "@ooiai/stackloom-ui/components/topui/metric-card"
import { DataGrid, DataGridContainer, dataGridFeatures, type DataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { DataGridPagination } from "@ooiai/stackloom-ui/components/reui/data-grid-pagination"
import { DataGridTable } from "@ooiai/stackloom-ui/components/reui/data-grid-table"
import { ScrollArea, ScrollBar } from "@ooiai/stackloom-ui/components/reui/scroll-area"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"
import {
  useTable,
  type ColumnDef,
  type PaginationState,
} from "@tanstack/react-table"
import { RefreshCwIcon } from "lucide-react"

interface MetricValue {
  label: string
  value: string | number
  hint?: string
  tone?: "default" | "success" | "warning"
  icon?: React.ReactNode
}

interface LogListPageViewProps<TData extends { id: string }> {
  title: string
  description: string
  emptyTitle: string
  emptyDescription: string
  metrics: MetricValue[]
  filters: React.ReactNode
  columns: ColumnDef<DataGridFeatures, TData>[]
  items: TData[]
  total: number
  isGridLoading: boolean
  isFetching: boolean
  pagination: PaginationState
  onPaginationChange: (pagination: PaginationState) => void
  onRefresh: () => void
  actions?: React.ReactNode
}

export function LogListPageView<TData extends { id: string }>({
  title,
  description,
  emptyTitle,
  emptyDescription,
  metrics,
  filters,
  columns,
  items,
  total,
  isGridLoading,
  isFetching,
  pagination,
  onPaginationChange,
  onRefresh,
  actions,
}: LogListPageViewProps<TData>) {
  const { t } = useI18n()
  const [columnOrder, setColumnOrder] = useState<string[]>(
    columns.map((column) => String(column.id))
  )

  const pageCount = useMemo(
    () => Math.max(1, Math.ceil(total / pagination.pageSize)),
    [pagination.pageSize, total]
  )

  const table = useTable({
    features: dataGridFeatures,
    defaultColumn: gridColumnDefaults,
    columns,
    data: items,
    pageCount,
    manualPagination: true,
    getRowId: (row) => row.id,
    state: {
      pagination,
      columnOrder,
    },
    onColumnOrderChange: setColumnOrder,
    onPaginationChange: (updater) => {
      const nextPagination =
        typeof updater === "function" ? updater(pagination) : updater

      onPaginationChange(nextPagination)
    },
  })

  return (
    <div className="w-full space-y-5 self-start">
      <ManagementPageHeader
        // eyebrow={t("navigation.tools.name")}
        title={title}
        description={description}
        actions={
          actions || (
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isFetching}
            >
              <RefreshCwIcon
                className={isFetching ? "animate-spin" : undefined}
              />
              {t("common.actions.refresh")}
            </Button>
          )
        }
      >
        <div className="grid gap-3 md:grid-cols-3">
          {metrics.map((metric) => isGridLoading ? (
            <div key={metric.label} className="rounded-2xl border border-border/70 p-4">
              <p className="text-sm text-muted-foreground">{metric.label}</p>
              <Skeleton className="mt-1 h-8 w-20" />
              {metric.hint && <Skeleton className="mt-3 h-5 w-2/3" />}
            </div>
          ) : (
            <MetricCard key={metric.label} {...metric} />
          ))}
        </div>
      </ManagementPageHeader>

      {filters}

      <DataGrid
        table={table}
        recordCount={total}
        isLoading={isGridLoading}
        loadingMode="skeleton"
        emptyMessage={
          <EntityEmptyState title={emptyTitle} description={emptyDescription} />
        }
        tableLayout={{
          columnsMovable: false,
        }}
      >
        <div className="w-full space-y-2.5" aria-busy={isGridLoading}>
          <DataGridContainer>
            <ScrollArea>
              <DataGridTable />
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </DataGridContainer>
          {total > 0 ? (
            <DataGridPagination
              info="{from} - {to} / {count}"
              rowsPerPageLabel={t("common.pagination.rowsPerPage")}
              previousPageLabel={t("common.pagination.previous")}
              nextPageLabel={t("common.pagination.next")}
            />
          ) : null}
        </div>
      </DataGrid>
    </div>
  )
}
