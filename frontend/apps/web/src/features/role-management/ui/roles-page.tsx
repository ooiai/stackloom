import { RoleAssignMenusDialog } from "./role-assign-menus-dialog"
import { RoleAssignPermsDialog } from "./role-assign-perms-dialog"
import { RoleMutateSheet } from "./role-mutate-sheet"
import { RolesPageView } from "./roles-page-container"
import { useRolesController } from "../model/use-roles-controller"

export function RolesPage() {
  const { view, sheet, assignMenusDialog, assignPermsDialog } =
    useRolesController()
  return (
    <>
      <RolesPageView {...view} />
      <RoleMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        role={sheet.role}
        parent={sheet.parent}
        isPending={sheet.isSubmitting}
        onOpenChange={(open) => {
          if (!open) sheet.onClose()
        }}
        onSubmit={sheet.onSubmit}
      />
      <RoleAssignMenusDialog
        open={assignMenusDialog.open}
        role={assignMenusDialog.role}
        menus={assignMenusDialog.menus}
        assignedIds={assignMenusDialog.assignedIds}
        isLoading={assignMenusDialog.isLoading}
        isSaving={assignMenusDialog.isSaving}
        onOpenChange={(open) => {
          if (!open) assignMenusDialog.onClose()
        }}
        onSave={assignMenusDialog.onSave}
      />
      <RoleAssignPermsDialog
        open={assignPermsDialog.open}
        role={assignPermsDialog.role}
        perms={assignPermsDialog.perms}
        assignedIds={assignPermsDialog.assignedIds}
        isLoading={assignPermsDialog.isLoading}
        isSaving={assignPermsDialog.isSaving}
        onOpenChange={(open) => {
          if (!open) assignPermsDialog.onClose()
        }}
        onSave={assignPermsDialog.onSave}
      />
    </>
  )
}
