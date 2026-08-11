"use client"

import { useMemo, useState } from "react"

import { EntityEmptyState } from "@ooiai/stackloom-ui/components/topui/entity-empty-state"
import type { UsersFilterValue } from "@/features/user-management/model/use-users-controller"
import { createUserColumns } from "@/features/user-management/ui/users-page-columns"
import { UsersPageFilters } from "@/features/user-management/ui/users-page-filters"
import { UsersPageHeader } from "@/features/user-management/ui/users-page-header"
import { DataGrid, DataGridContainer } from "@ooiai/stackloom-ui/components/reui/data-grid"
import { DataGridPagination } from "@ooiai/stackloom-ui/components/reui/data-grid-pagination"
import { DataGridTable } from "@ooiai/stackloom-ui/components/reui/data-grid-table"
import { type Filter } from "@ooiai/stackloom-ui/components/reui/filters"
import { ScrollArea, ScrollBar } from "@ooiai/stackloom-ui/components/reui/scroll-area"
import type { UserData } from "@/features/user-management/api/user.contracts"
import { getCoreRowModel, useReactTable } from "@tanstack/react-table"
import { useI18n } from "@/shared/i18n/provider"

interface UsersPageViewProps {
  permissions: {
    canCreate: boolean
    canEdit: boolean
    canAssignRoles: boolean
    canDelete: boolean
    hasAnyRowAction: boolean
  }
  filters: Filter<UsersFilterValue>[]
  users: UserData[]
  total: number
  isFetching: boolean
  pagination: { pageIndex: number; pageSize: number }
  onPaginationChange: (pagination: {
    pageIndex: number
    pageSize: number
  }) => void
  onFiltersChange: (filters: Filter<UsersFilterValue>[]) => void
  onClearFilters: () => void
  onRefresh: () => void
  onOpenCreate: () => void
  onOpenEdit: (user: UserData) => void
  onOpenAssignRoles: (user: UserData) => void
  onDelete: (user: UserData) => void
}

export function UsersPageView({
  permissions,
  filters,
  users,
  total,
  isFetching,
  pagination,
  onPaginationChange,
  onFiltersChange,
  onClearFilters,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
  onOpenAssignRoles,
  onDelete,
}: UsersPageViewProps) {
  const { t } = useI18n()
  const columns = useMemo(
    () =>
      createUserColumns({
        permissions,
        t,
        onOpenEdit,
        onOpenAssignRoles,
        onDelete,
      }),
    [onDelete, onOpenEdit, onOpenAssignRoles, permissions, t]
  )

  const [columnOrder, setColumnOrder] = useState<string[]>(
    columns.map((column) => String(column.id))
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: users,
    pageCount: Math.max(1, Math.ceil(total / pagination.pageSize)),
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
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="w-full space-y-5 self-start">
      <UsersPageHeader
        canCreate={permissions.canCreate}
        isFetching={isFetching}
        onRefresh={onRefresh}
        onOpenCreate={onOpenCreate}
      />

      <UsersPageFilters
        filters={filters}
        onFiltersChange={onFiltersChange}
        onClearFilters={onClearFilters}
      />

      <DataGrid
        table={table}
        recordCount={total}
        isLoading={isFetching}
        loadingMode="spinner"
        loadingMessage={t("common.loading.default")}
        emptyMessage={
          <EntityEmptyState
            title={t("users.page.emptyTitle")}
            description={t("users.page.emptyDescription")}
          />
        }
        tableLayout={{
          columnsMovable: false,
        }}
      >
        <div className="w-full space-y-2.5">
          <DataGridContainer className="[&_svg.animate-spin]:text-primary">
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
