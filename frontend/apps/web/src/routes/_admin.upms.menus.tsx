import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { MenuMutateSheet, MenusPageView, useMenusController } from "@/features/menu-management"
export const Route = createFileRoute("/_admin/upms/menus" )({ validateSearch: validateTreeSearch, component: MenusRoute })
function MenusRoute() { const { view, sheet } = useMenusController(); return <><MenusPageView {...view} /><MenuMutateSheet open={sheet.open} mode={sheet.mode} menu={sheet.menu} parent={sheet.parent} isPending={sheet.isSubmitting} onOpenChange={(open) => { if (!open) sheet.onClose() }} onSubmit={sheet.onSubmit} /></> }
