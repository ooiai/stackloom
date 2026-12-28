"use client"

import type { RoleTenant } from "../model/use-user-assign-roles"
import { RoleTenantPicker } from "./role-tenant-picker"
import { ListSkeleton } from "@/shared/ui/loading-skeletons"
import { useMemo, useState } from "react"

import {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogPopup,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@ooiai/stackloom-ui/components/topui/dialog"
import { ShieldIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { AssignmentTree } from "@/shared/ui/assignment-tree"
import { useI18n } from "@/shared/i18n/provider"
import type {
  UserRoleItemData,
  UserData,
} from "@/features/user-management/api/user.contracts"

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
  tenant: RoleTenant | null
  onTenantChange?: (tenant: RoleTenant) => void
  needsMembership: boolean
  membershipStatus?: number | null
  crossTenant: boolean
  roles: UserRoleItemData[]
  isLoading: boolean
  loadFailed: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (roleIds: string[]) => void
}

export function UserAssignRolesDialog(props: UserAssignRolesDialogProps) {
  const { open, user, roles, tenant, onOpenChange } = props
  const resetKey = [tenant?.id, buildDialogResetKey(open, user, roles)].join(
    "|"
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-h-[92dvh] max-w-lg flex-col gap-0 rounded-3xl">
          <UserAssignRolesDialogContent key={resetKey} {...props} />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

function UserAssignRolesDialogContent({
  user,
  tenant,
  onTenantChange,
  needsMembership,
  membershipStatus,
  crossTenant,
  roles,
  isLoading,
  loadFailed,
  isSaving,
  onSave,
}: UserAssignRolesDialogProps) {
  const inactive =
    crossTenant && (membershipStatus === 0 || membershipStatus === 2)
  const { t } = useI18n()

  const { systemTree, tenantTree, visibleRoleCount } = useMemo(() => {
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
    () =>
      new Set(roles.filter((role) => role.is_assigned).map((role) => role.id))
  )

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

      {tenant && (
        <div className="mx-6 mb-4 flex items-center gap-3 rounded-lg bg-muted/40 p-3">
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("users.assignRoles.target")}
          </span>
          <RoleTenantPicker
            tenant={tenant}
            onChange={onTenantChange}
            disabled={isSaving}
          />
          {!loadFailed && !isLoading && (
            <span className="shrink-0 text-xs font-medium text-muted-foreground">
              {t(
                membershipStatus === 2
                  ? "users.assignRoles.pending"
                  : membershipStatus === 0
                    ? "users.assignRoles.disabled"
                    : needsMembership
                      ? "users.assignRoles.notJoined"
                      : "users.assignRoles.joined"
              )}
            </span>
          )}
        </div>
      )}

      {/* Body */}
      <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">
        {loadFailed ? (
          <p
            role="alert"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            {t("users.assignRoles.loadFailed")}
          </p>
        ) : isLoading ? (
          <ListSkeleton />
        ) : inactive ? (
          <p
            role="status"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            {t("users.assignRoles.inactive")}
          </p>
        ) : visibleRoleCount === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("users.assignRoles.empty")}
          </p>
        ) : (
          <div className="space-y-5">
            {crossTenant && (
              <p className="text-xs text-muted-foreground">
                {t("users.assignRoles.webRoles")}
              </p>
            )}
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
          disabled={
            !tenant ||
            inactive ||
            isLoading ||
            loadFailed ||
            isSaving ||
            (crossTenant && !roles.length)
          }
          onClick={() => onSave(Array.from(selectedIds))}
        >
          {isSaving ? <Spinner className="size-4" /> : null}
          {t("common.actions.save")}
        </Button>
      </div>
    </>
  )
}
