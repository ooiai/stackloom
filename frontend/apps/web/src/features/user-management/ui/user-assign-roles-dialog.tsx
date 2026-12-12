"use client"

import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { useMemo, useState } from "react"

import { Dialog, DialogPortal, DialogOverlay, DialogPopup, DialogTitle, DialogDescription, DialogClose } from "@ooiai/stackloom-ui/components/topui/dialog"
import { ShieldIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { AssignmentTree } from "@/shared/ui/assignment-tree"
import { useI18n } from "@/shared/i18n/provider"
import type { UserRoleItemData, UserData } from "@/features/user-management/api/user.contracts"

interface UserRoleTreeNode extends UserRoleItemData {
  children: UserRoleTreeNode[]
}

const HIDDEN_SYSTEM_ROLE_CODES = new Set(["TENANT"])

function shouldHideAssignableRole(role: UserRoleItemData) {
  return role.tenant_id === null && HIDDEN_SYSTEM_ROLE_CODES.has(role.code)
}

function buildAssignRoleTree(items: UserRoleItemData[]): UserRoleTreeNode[] {
  const sorted = [...items].sort(
    (a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "zh-CN")
  )
  const nodeMap = new Map<string, UserRoleTreeNode>()
  const roots: UserRoleTreeNode[] = []

  for (const item of sorted) {
    nodeMap.set(item.id, { ...item, children: [] })
  }

  for (const item of sorted) {
    const node = nodeMap.get(item.id)!
    if (item.parent_id && nodeMap.has(item.parent_id)) {
      nodeMap.get(item.parent_id)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  return roots
}

function buildDialogResetKey(
  open: boolean,
  user: UserData | null,
  roles: UserRoleItemData[]
): string {
  const roleSignature = roles
    .map((role) =>
      [
        role.id,
        role.parent_id ?? "root",
        role.tenant_id ?? "system",
        role.sort,
        role.is_assigned ? "assigned" : "unassigned",
      ].join(":")
    )
    .join("|")

  return [user?.id ?? "no-user", open ? "open" : "closed", roleSignature].join(
    "-"
  )
}

interface UserAssignRolesDialogProps {
  open: boolean
  user: UserData | null
  roles: UserRoleItemData[]
  isLoading: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (roleIds: string[]) => Promise<void>
}

export function UserAssignRolesDialog({
  open,
  user,
  roles,
  isLoading,
  isSaving,
  onOpenChange,
  onSave,
}: UserAssignRolesDialogProps) {
  const resetKey = useMemo(
    () => buildDialogResetKey(open, user, roles),
    [open, roles, user]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-w-lg flex-col gap-0 rounded-3xl">
          <UserAssignRolesDialogContent
            key={resetKey}
            user={user}
            roles={roles}
            isLoading={isLoading}
            isSaving={isSaving}
            onSave={onSave}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

interface UserAssignRolesDialogContentProps {
  user: UserData | null
  roles: UserRoleItemData[]
  isLoading: boolean
  isSaving: boolean
  onSave: (roleIds: string[]) => Promise<void>
}

function UserAssignRolesDialogContent({
  user,
  roles,
  isLoading,
  isSaving,
  onSave,
}: UserAssignRolesDialogContentProps) {
  const { t } = useI18n()

  const {
    systemTree,
    tenantTree,
    visibleRoleCount,
  } = useMemo(() => {
    const visibleSystemRoles = roles.filter(
      (role) => role.tenant_id === null && !shouldHideAssignableRole(role)
    )
    const visibleTenantRoles = roles.filter((role) => role.tenant_id !== null)
    const systemTree = buildAssignRoleTree(visibleSystemRoles)
    const tenantTree = buildAssignRoleTree(visibleTenantRoles)

    return {
      systemTree,
      tenantTree,
      visibleRoleCount: visibleSystemRoles.length + visibleTenantRoles.length,
    }
  }, [roles])

  // Keep exact assignments, including hidden system roles, until a branch is toggled.
  const [selectedIds, setSelectedIds] = useState(
    () => new Set(roles.filter((role) => role.is_assigned).map((role) => role.id))
  )

  const handleSave = async () => {
    await onSave(Array.from(selectedIds))
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-start gap-4 px-6 pt-6 pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-muted/30">
          <ShieldIcon className="size-5 text-muted-foreground" />
        </div>
        <div className="space-y-1">
          <DialogTitle className="text-base font-semibold">
            {t("users.assignRoles.title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {user
              ? t("users.assignRoles.description", {
                  username: user.username,
                })
              : null}
          </DialogDescription>
        </div>
      </div>

      {/* Body */}
      <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">
        {isLoading ? (
          <ListSkeleton />
        ) : visibleRoleCount === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("users.assignRoles.empty")}
          </p>
        ) : (
          <div className="space-y-5">
            {systemTree.length > 0 ? (
              <AssignmentTree
                label={t("users.assignRoles.systemRoles")}
                tree={systemTree}
                selectedIds={selectedIds}
                leafIcon={ShieldIcon}
                onChange={setSelectedIds}
              />
            ) : null}
            {tenantTree.length > 0 ? (
              <AssignmentTree
                label={t("users.assignRoles.tenantRoles")}
                tree={tenantTree}
                selectedIds={selectedIds}
                leafIcon={ShieldIcon}
                onChange={setSelectedIds}
              />
            ) : null}
          </div>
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
