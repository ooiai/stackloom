"use client"

import { PermStatusBadge } from "@/features/permission-management/ui/perm-status-badge"
import { findPermNode } from "@/features/permission-management/lib/permission.helpers"
import type { PermTreeNode } from "@/features/permission-management/lib/permission.helpers"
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
import type { PermData } from "@/features/permission-management/api/permission.contracts"
import type { DataGridFeatures } from "@ooiai/stackloom-ui/components/reui/data-grid"
import type { ColumnDef } from "@tanstack/react-table"
import {
  ArrowRightIcon,
  CopyIcon,
  Edit3Icon,
  EllipsisIcon,
  FolderOpenIcon,
  PlusIcon,
  KeyRoundIcon,
  Trash2Icon,
} from "lucide-react"

export function createPermColumns({
  permissions,
  t,
  tree,
  onSelectNode,
  onOpenAddChild,
  onOpenEdit,
  onOpenCopy,
  onDelete,
}: {
  permissions: {
    canAddChild: boolean
    canEdit: boolean
    canDelete: (perm: PermData) => boolean
  }
  t: TranslateFn
  tree: PermTreeNode[]
  onSelectNode: (id: string | null) => void
  onOpenAddChild: (parentId: string) => void
  onOpenEdit: (perm: PermData) => void
  onOpenCopy: (perm: PermData) => void
  onDelete: (perm: PermData) => void
}): ColumnDef<DataGridFeatures, PermData>[] {
  return [
    {
      accessorKey: "name",
      id: "name",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.name")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => {
        const node = findPermNode(tree, row.original.id)
        const childCount = node?.children.length ?? 0

        return (
          <div className="flex items-center gap-2.5">
            {childCount > 0 ? (
              <FolderOpenIcon className="size-3.5 text-muted-foreground" />
            ) : (
              <KeyRoundIcon className="size-3.5 text-muted-foreground" />
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">
                {row.original.name}
              </div>
              <div
                hidden
                className="truncate text-[12px] text-muted-foreground"
              >
                {row.original.code}
              </div>
            </div>
            {childCount > 0 ? (
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                {t("perms.table.childCount", { count: childCount })}
              </span>
            ) : null}
          </div>
        )
      },
      size: 220,
      enableSorting: false,
    },
    {
      accessorKey: "code",
      id: "code",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.code")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => (
        <code className="rounded-md bg-primary/5 px-1.5 py-1 text-xs text-primary">
          {row.original.code || t("common.misc.none")}
        </code>
      ),
      size: 180,
      enableSorting: false,
    },
    {
      accessorKey: "resource",
      id: "resource",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.resource")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => (
        <code className="rounded-md bg-primary/5 px-1.5 py-1 text-xs text-primary">
          {row.original.resource || t("common.misc.none")}
        </code>
      ),
      size: 180,
      enableSorting: false,
    },
    {
      accessorKey: "method",
      id: "method",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.method")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => (
        <code className="rounded-md bg-primary/5 px-1.5 py-1 text-xs text-primary">
          {row.original.method || t("common.misc.none")}
        </code>
      ),
      size: 110,
      enableSorting: false,
    },
    {
      accessorKey: "sort",
      id: "sort",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.sort")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => (
        <code className="rounded-md bg-primary/5 px-1.5 py-1 text-xs text-primary">
          {row.original.sort}
        </code>
      ),
      size: 110,
      enableSorting: false,
    },
    {
      accessorKey: "action",
      id: "action",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.action")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => (
        <span className="line-clamp-2 text-sm leading-5 text-muted-foreground">
          {row.original.action || t("common.misc.none")}
        </span>
      ),
      size: 240,
      enableSorting: false,
    },
    {
      accessorKey: "status",
      id: "status",
      header: ({ column }) => (
        <DataGridColumnHeader
          title={t("perms.table.status")}
          column={column}
          className="font-medium"
        />
      ),
      cell: ({ row }) => <PermStatusBadge status={row.original.status} />,
      size: 110,
      enableSorting: false,
    },
    // {
    //   accessorKey: "updated_at",
    //   id: "updated_at",
    //   header: ({ column }) => (
    //     <DataGridColumnHeader
    //       title={t("perms.table.updatedAt")}
    //       column={column}
    //       className="font-medium"
    //     />
    //   ),
    //   cell: ({ row }) => (
    //     <span className="text-[12px] text-muted-foreground">
    //       {formatDateTimeAt(row.original.updated_at)}
    //     </span>
    //   ),
    //   size: 170,
    //   enableSorting: false,
    // },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button size="icon-sm" variant="ghost" />}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end">
            <DropdownMenuItem onClick={() => onSelectNode(row.original.id)}>
              <ArrowRightIcon />
              {t("common.actions.viewChildren")}
            </DropdownMenuItem>
            {permissions.canAddChild ? (
              <DropdownMenuItem onClick={() => onOpenAddChild(row.original.id)}>
                <PlusIcon />
                {t("common.actions.addChild")}
              </DropdownMenuItem>
            ) : null}
            {permissions.canAddChild || permissions.canEdit ? (
              <DropdownMenuSeparator />
            ) : null}
            {permissions.canEdit ? (
              <DropdownMenuItem onClick={() => onOpenEdit(row.original)}>
                <Edit3Icon />
                {t("common.actions.edit")}
              </DropdownMenuItem>
            ) : null}
            {permissions.canAddChild ? (
              <DropdownMenuItem onClick={() => onOpenCopy(row.original)}>
                <CopyIcon />
                {t("common.actions.copy")}
              </DropdownMenuItem>
            ) : null}
            {(permissions.canAddChild || permissions.canEdit) &&
            permissions.canDelete(row.original) ? (
              <DropdownMenuSeparator />
            ) : null}
            {permissions.canDelete(row.original) ? (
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
      ),
      size: 60,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    },
  ]
}
