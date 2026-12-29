"use client"

import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { useMemo, useState } from "react"

import { Dialog, DialogPortal, DialogOverlay, DialogPopup, DialogTitle, DialogDescription, DialogClose } from "@ooiai/stackloom-ui/components/topui/dialog"
import { KeyIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { AssignmentTree, getTreeChecks } from "@/shared/ui/assignment-tree"
import { useI18n } from "@/shared/i18n/provider"
import type { RoleData } from "@/features/role-management/api/role.contracts"
import type { PermTreeNodeData } from "@/entities/access-control"

function buildTreeSignature(nodes: PermTreeNodeData[]): string {
  const parts: string[] = []

  const walk = (items: PermTreeNodeData[]) => {
    for (const item of items) {
      parts.push(item.id)
      if (item.children.length > 0) {
        walk(item.children)
      }
    }
  }

  walk(nodes)
  return parts.join(",")
}

function buildDialogResetKey(
  open: boolean,
  role: RoleData | null,
  perms: PermTreeNodeData[],
  assignedIds: string[]
): string {
  const treeSignature = buildTreeSignature(perms)
  const assignedSignature = [...assignedIds].sort().join(",")

  return [
    role?.id ?? "no-role",
    open ? "open" : "closed",
    treeSignature,
    assignedSignature,
  ].join("-")
}

interface RoleAssignPermsDialogProps {
  open: boolean
  role: RoleData | null
  perms: PermTreeNodeData[]
  assignedIds: string[]
  requiredBy: Record<string, string[]>
  loadFailed: boolean
  isLoading: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (ids: string[]) => void
}

export function RoleAssignPermsDialog({
  open,
  role,
  perms,
  assignedIds,
  requiredBy,
  loadFailed,
  isLoading,
  isSaving,
  onOpenChange,
  onSave,
}: RoleAssignPermsDialogProps) {
  const resetKey = useMemo(
    () => buildDialogResetKey(open, role, perms, [...assignedIds, ...Object.keys(requiredBy)]),
    [open, role, perms, assignedIds, requiredBy]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-w-lg flex-col gap-0 rounded-3xl">
          <RoleAssignPermsDialogContent
            key={resetKey}
            role={role}
            perms={perms}
            assignedIds={assignedIds}
            requiredBy={requiredBy}
            loadFailed={loadFailed}
            isLoading={isLoading}
            isSaving={isSaving}
            onSave={onSave}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

interface RoleAssignPermsDialogContentProps {
  role: RoleData | null
  perms: PermTreeNodeData[]
  assignedIds: string[]
  requiredBy: Record<string, string[]>
  loadFailed: boolean
  isLoading: boolean
  isSaving: boolean
  onSave: (ids: string[]) => void
}

function RoleAssignPermsDialogContent({
  role,
  perms,
  assignedIds,
  requiredBy,
  loadFailed,
  isLoading,
  isSaving,
  onSave,
}: RoleAssignPermsDialogContentProps) {
  const { t } = useI18n()

  const locks = new Map(
    Object.entries(requiredBy).map(([id, menus]) => [
      id,
      {
        label: t("roles.assignMenus.required"),
        title: t("roles.assignPerms.requiredBy", { menus: menus.join(" / ") }),
      },
    ] as const)
  )
  const [selectedIds, setSelectedIds] = useState(
    () => getTreeChecks(perms, new Set([...assignedIds, ...locks.keys()])).checked
  )

  return (
    <>
      {/* Header */}
      <div className="flex items-start gap-4 px-6 pt-6 pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-muted/30">
          <KeyIcon className="size-5 text-muted-foreground" />
        </div>
        <div className="space-y-1">
          <DialogTitle className="text-base font-semibold">
            {t("roles.assignPerms.title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {role
              ? t("roles.assignPerms.description", {
                  roleName: role.name,
                })
              : null}
          </DialogDescription>
        </div>
      </div>

      {/* Body */}
      <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">
        {loadFailed ? (
          <p role="alert" className="py-6 text-center text-sm text-muted-foreground">
            {t("roles.assignPerms.failed")}
          </p>
        ) : isLoading ? (
          <ListSkeleton />
        ) : perms.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("roles.assignPerms.empty")}
          </p>
        ) : (
          <AssignmentTree
            tree={perms}
            locks={locks}
            selectedIds={selectedIds}
            leafIcon={KeyIcon}
            onChange={setSelectedIds}
          />
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-2 border-t border-border/50 px-6 py-4">
        <DialogClose
          render={<Button type="button" variant="outline" />}
          disabled={isSaving}
        >
          {t("common.actions.cancel")}
        </DialogClose>
        <Button
          type="button"
          disabled={isLoading || loadFailed || isSaving}
          onClick={() => onSave(Array.from(selectedIds))}
        >
          {isSaving ? <Spinner className="size-4" /> : null}
          {t("common.actions.save")}
        </Button>
      </div>
    </>
  )
}
