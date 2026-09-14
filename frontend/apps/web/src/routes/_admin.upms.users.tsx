import { validatePaginationSearch } from "@/shared/routing/pagination-search"
import { createFileRoute } from "@tanstack/react-router"
import { UserAssignRolesDialog, UserMutateSheet, UsersPageView, useUsersController } from "@/features/user-management"
export const Route = createFileRoute("/_admin/upms/users" )({ validateSearch: validatePaginationSearch, component: UsersRoute })
function UsersRoute() { const { view, sheet, assignRolesDialog } = useUsersController(); return <><UsersPageView {...view} /><UserMutateSheet open={sheet.open} mode={sheet.mode} user={sheet.user} isPending={sheet.isSubmitting} onOpenChange={(open) => { if (!open) sheet.onClose() }} onSubmit={sheet.onSubmit} /><UserAssignRolesDialog open={assignRolesDialog.open} user={assignRolesDialog.user} roles={assignRolesDialog.roles} isLoading={assignRolesDialog.isLoading} isSaving={assignRolesDialog.isSaving} onOpenChange={(open) => { if (!open) assignRolesDialog.onClose() }} onSave={assignRolesDialog.onSave} /></> }
