import { useUsersController } from "../model/use-users-controller"
import { UserAssignRolesDialog } from "./user-assign-roles-dialog"
import { UserMutateSheet } from "./user-mutate-sheet"
import { UsersPageView } from "./users-page-container"

export function UsersPage() {
  const { view, sheet, assignRolesDialog } = useUsersController()

  return (
    <>
      <UsersPageView {...view} />
      <UserMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        user={sheet.user}
        isPending={sheet.isSubmitting}
        onOpenChange={(open) => {
          if (!open) sheet.onClose()
        }}
        onSubmit={sheet.onSubmit}
      />
      <UserAssignRolesDialog
        open={assignRolesDialog.open}
        user={assignRolesDialog.user}
        roles={assignRolesDialog.roles}
        isLoading={assignRolesDialog.isLoading}
        isSaving={assignRolesDialog.isSaving}
        onOpenChange={(open) => {
          if (!open) assignRolesDialog.onClose()
        }}
        onSave={assignRolesDialog.onSave}
      />
    </>
  )
}
