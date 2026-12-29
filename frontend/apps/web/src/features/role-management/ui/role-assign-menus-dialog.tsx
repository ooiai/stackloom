"use client"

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
import { Checkbox } from "@ooiai/stackloom-ui/components/reui/checkbox"
import { LayoutGridIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { AssignmentTree, getTreeChecks } from "@/shared/ui/assignment-tree"
import { useI18n } from "@/shared/i18n/provider"
import type {
  AssignRoleMenusParam,
  MenuActionChoice,
  RoleData,
  RoleMenuAction,
} from "@/features/role-management/api/role.contracts"
import type { MenuTreeNodeData } from "@/entities/navigation"

interface RoleAssignMenusDialogProps {
  open: boolean
  role: RoleData | null
  menus: MenuTreeNodeData[]
  assignedIds: string[]
  actions?: RoleMenuAction[] | null
  isLoading: boolean
  loadFailed: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (params: AssignRoleMenusParam) => void
}

export function RoleAssignMenusDialog({
  open,
  onOpenChange,
  ...props
}: RoleAssignMenusDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => !props.isSaving && onOpenChange(value)}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-w-xl flex-col gap-0 rounded-3xl">
          <RoleAssignMenusDialogContent
            key={JSON.stringify([
              open,
              props.role?.id,
              props.assignedIds,
              props.actions,
              props.menus,
            ])}
            {...props}
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

function RoleAssignMenusDialogContent({
  role,
  menus,
  assignedIds,
  actions,
  isLoading,
  loadFailed,
  isSaving,
  onSave,
}: Omit<RoleAssignMenusDialogProps, "open" | "onOpenChange">) {
  const { t } = useI18n()
  const [selectedIds, setSelectedIds] = useState(
    () => getTreeChecks(menus, new Set(assignedIds)).checked
  )
  const [optional, setOptional] = useState(() => new Map<string, boolean>())
  const groups = useMemo(() => {
    const result = new Map<string, RoleMenuAction[]>()
    for (const action of actions ?? []) {
      const group = result.get(action.menu_id) ?? []
      group.push(action)
      result.set(action.menu_id, group)
    }
    return result
  }, [actions])

  // One permission may be optional here but required by another selected page.
  const choices = new Map<string, MenuActionChoice>()
  for (const { menu_id, perm_id, required, assigned } of actions ?? []) {
    if (!selectedIds.has(menu_id)) continue
    const locked = required || !!choices.get(perm_id)?.required
    choices.set(perm_id, {
      perm_id,
      assigned,
      required: locked,
      checked: locked || (optional.get(perm_id) ?? assigned),
    })
  }

  function renderActions({ id }: { id: string }) {
    const group = groups.get(id)
    if (!group) return null
    const active = selectedIds.has(id)
    return (
      <div className="my-1 ml-12 grid gap-x-3 gap-y-1 rounded-lg bg-muted/40 p-2 sm:grid-cols-2">
        {group.map((action) => {
          const choice = choices.get(action.perm_id)
          const locked = choice?.required ?? action.required
          return (
            <label
              key={action.perm_id}
              title={action.code}
              className="flex items-center gap-2 px-2 py-1.5 text-sm has-disabled:text-muted-foreground"
            >
              <Checkbox
                checked={active && !!choice?.checked}
                disabled={!active || locked || isSaving}
                onCheckedChange={(checked) =>
                  setOptional(new Map(optional).set(action.perm_id, checked))
                }
              />
              <span>{action.name}</span>
              {locked && (
                <span className="text-xs text-primary">
                  {t("roles.assignMenus.required")}
                </span>
              )}
            </label>
          )
        })}
      </div>
    )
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
          {!!actions?.length && (
            <p className="text-xs text-muted-foreground">
              {t("roles.assignMenus.hint")}
            </p>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="max-h-[60vh] overflow-y-auto px-6 pb-2">
        {loadFailed ? (
          <p
            role="alert"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            {t("roles.assignMenus.failed")}
          </p>
        ) : isLoading ? (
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
            renderDetails={renderActions}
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
          disabled={isLoading || loadFailed || isSaving}
          onClick={() =>
            role &&
            onSave({
              role_id: role.id,
              menu_ids: Array.from(selectedIds),
              actions: actions ? Array.from(choices.values()) : undefined,
            })
          }
        >
          {isSaving ? <Spinner className="size-4" /> : null}
          {t("common.actions.save")}
        </Button>
      </div>
    </>
  )
}
