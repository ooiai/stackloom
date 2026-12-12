"use client"

import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { EntityNameCell } from "@ooiai/stackloom-ui/components/topui/entity-name-cell"
import { UserStatusBadge } from "@/features/user-management/ui/user-status-badge"
import { DataGridColumnHeader } from "@ooiai/stackloom-ui/components/reui/data-grid-column-header"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ooiai/stackloom-ui/components/ui/dropdown-menu"
import type { TranslateFn } from "@/shared/i18n/messages"
import { formatDateTimeAt } from "@/shared/lib/date/time"
import { resolveAwsObjectUrl } from "@/shared/api/object-storage/object-ref"
import { getUserAvatarFallback, getUserDisplayName } from "@/features/user-management/lib/user.helpers"
import type { UserData } from "@/features/user-management/api/user.contracts"
import type { DataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import type { ColumnDef } from "@tanstack/react-table"
import { Edit3Icon, EllipsisIcon, ShieldIcon, Trash2Icon } from "lucide-react"

interface CreateUserColumnsOptions {
  permissions: {
    canEdit: boolean
    canAssignRoles: boolean
    canDelete: boolean
    hasAnyRowAction: boolean
  }
  t: TranslateFn
  onOpenEdit: (user: UserData) => void
  onOpenAssignRoles: (user: UserData) => void
  onDelete: (user: UserData) => void
}

export function createUserColumns({
  permissions,
  t,
  onOpenEdit,
  onOpenAssignRoles,
  onDelete,
}: CreateUserColumnsOptions): ColumnDef<DataGridFeatures, UserData>[] {
  const columns: ColumnDef<DataGridFeatures, UserData>[] = [
    {
      accessorKey: "username",
      id: "username",
      meta: {
        skeleton: (
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ),
      },
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.user")}
          column={column}
        />
      ),
      cell: ({ row }) => (
        <EntityNameCell
          avatarAlt={getUserDisplayName(row.original)}
          avatarFallback={getUserAvatarFallback(row.original)}
          imageSrc={resolveAwsObjectUrl(row.original.avatar_url ?? undefined)}
          title={getUserDisplayName(row.original)}
          description={row.original.username || row.original.email || ""}
        />
      ),
      size: 240,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "nickname",
      id: "nickname",
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.nickname")}
          column={column}
        />
      ),
      cell: ({ row }) => (
        <span className="font-medium">{row.original.nickname || "-"}</span>
      ),
      size: 200,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "phone",
      id: "phone",
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.phone")}
          column={column}
        />
      ),
      cell: ({ row }) => <span>{row.original.phone || "-"}</span>,
      size: 160,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "email",
      id: "email",
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.email")}
          column={column}
        />
      ),
      cell: ({ row }) => <span>{row.original.email || "-"}</span>,
      size: 220,
      enableSorting: false,
    },
    {
      accessorKey: "status",
      id: "status",
      meta: { skeleton: <Skeleton className="h-5 w-12 rounded-full" /> },
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.status")}
          column={column}
        />
      ),
      cell: ({ row }) => <UserStatusBadge status={row.original.status} />,
      size: 110,
      enableSorting: false,
    },
    {
      accessorKey: "created_at",
      id: "created_at",
      header: ({ column }) => (
        <DataGridColumnHeader
          className="font-medium"
          title={t("users.table.createdAt")}
          column={column}
        />
      ),
      cell: ({ row }) => (
        <span>{formatDateTimeAt(row.original.created_at)}</span>
      ),
      size: 180,
      enableSorting: false,
    },
  ]

  if (!permissions.hasAnyRowAction) {
    return columns
  }

  columns.push({
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const hasManageAction = permissions.canEdit || permissions.canAssignRoles

        return (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button className="size-7" variant="ghost" />}
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end">
              {permissions.canEdit ? (
                <DropdownMenuItem onClick={() => onOpenEdit(row.original)}>
                  <Edit3Icon />
                  {t("common.actions.edit")}
                </DropdownMenuItem>
              ) : null}
              {permissions.canAssignRoles ? (
                <DropdownMenuItem onClick={() => onOpenAssignRoles(row.original)}>
                  <ShieldIcon />
                  {t("users.assignRoles.action")}
                </DropdownMenuItem>
              ) : null}
              {hasManageAction && permissions.canDelete ? <DropdownMenuSeparator /> : null}
              {permissions.canDelete ? (
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(row.original)}
                >
                  <Trash2Icon />
                  {t("common.actions.delete")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 60,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    })

  return columns
}
