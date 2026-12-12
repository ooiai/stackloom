"use client"

import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { useMemo, useState } from "react"

import { Dialog, DialogPortal, DialogOverlay, DialogPopup, DialogTitle, DialogDescription, DialogClose } from "@ooiai/stackloom-ui/components/topui/dialog"
import { LayoutGridIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { AssignmentTree, getTreeChecks } from "@/shared/ui/assignment-tree"
import { useI18n } from "@/shared/i18n/provider"
import type { RoleData } from "@/features/role-management/api/role.contracts"
import type { MenuTreeNodeData } from "@/entities/navigation"

function buildTreeSignature(nodes: MenuTreeNodeData[]): string {
  const parts: string[] = []

  const walk = (items: MenuTreeNodeData[]) => {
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
  menus: MenuTreeNodeData[],
  assignedIds: string[]
): string {
  const treeSignature = buildTreeSignature(menus)
  const assignedSignature = [...assignedIds].sort().join(",")

  return [
    role?.id ?? "no-role",
    open ? "open" : "closed",
    treeSignature,
    assignedSignature,
  ].join("-")
}

interface RoleAssignMenusDialogProps {
  open: boolean
  role: RoleData | null
  menus: MenuTreeNodeData[]
  assignedIds: string[]
  isLoading: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (ids: string[]) => Promise<void>
}

export function RoleAssignMenusDialog({
  open,
  role,
  menus,
  assignedIds,
  isLoading,
  isSaving,
  onOpenChange,
  onSave,
}: RoleAssignMenusDialogProps) {
  const resetKey = useMemo(
    () => buildDialogResetKey(open, role, menus, assignedIds),
    [open, role, menus, assignedIds]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-w-lg flex-col gap-0 rounded-3xl">
          <RoleAssignMenusDialogContent
            key={resetKey}
            role={role}
            menus={menus}
            assignedIds={assignedIds}
            isLoading={isLoading}
            isSaving={isSaving}
            onSave={onSave}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

interface RoleAssignMenusDialogContentProps {
  role: RoleData | null
  menus: MenuTreeNodeData[]
  assignedIds: string[]
  isLoading: boolean
  isSaving: boolean
  onSave: (ids: string[]) => Promise<void>
}

function RoleAssignMenusDialogContent({
  role,
  menus,
  assignedIds,
  isLoading,
  isSaving,
  onSave,
}: RoleAssignMenusDialogContentProps) {
  const { t } = useI18n()

  const [selectedIds, setSelectedIds] = useState(
    () => getTreeChecks(menus, new Set(assignedIds)).checked
  )

  const handleSave = async () => {
    await onSave(Array.from(selectedIds))
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-start gap-4 px-6 pt-6 pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-muted/30">
          <LayoutGridIcon className="size-5 text-muted-foreground" />
        </div>
        <div className="space-y-1">
          <DialogTitle className="text-base font-semibold">
            {t("roles.assignMenus.title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {role
              ? t("roles.assignMenus.description", {
                  roleName: role.name,
                })
              : null}
          </DialogDescription>
        </div>
      </div>

      {/* Body */}
      <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">
        {isLoading ? (
          <ListSkeleton />
        ) : menus.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("roles.assignMenus.empty")}
          </p>
        ) : (
          <AssignmentTree
            tree={menus}
            selectedIds={selectedIds}
            leafIcon={LayoutGridIcon}
            onChange={setSelectedIds}
            showCode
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
          disabled={isLoading || isSaving}
          onClick={() => void handleSave()}
        >
          {isSaving ? <Spinner className="size-4" /> : null}
          {t("common.actions.save")}
        </Button>
      </div>
    </>
  )
}
