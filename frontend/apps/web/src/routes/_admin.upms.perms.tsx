import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { PermMutateSheet, PermsPageView, usePermsController } from "@/features/permission-management"
export const Route = createFileRoute("/_admin/upms/perms" )({ validateSearch: validateTreeSearch, component: PermsRoute })
function PermsRoute() { const { view, sheet } = usePermsController(); return <><PermsPageView {...view} /><PermMutateSheet open={sheet.open} mode={sheet.mode} perm={sheet.perm} parent={sheet.parent} parentTree={sheet.parentTree} isParentTreeLoading={sheet.isParentTreeLoading} isPending={sheet.isSubmitting} onOpenChange={(open) => { if (!open) sheet.onClose() }} onSubmit={sheet.onSubmit} /></> }
