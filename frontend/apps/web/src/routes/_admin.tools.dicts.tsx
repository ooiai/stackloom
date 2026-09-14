import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { DictMutateSheet, DictsPageView, useDictsController } from "@/features/dictionary-management"
export const Route = createFileRoute("/_admin/tools/dicts" )({ validateSearch: validateTreeSearch, component: DictsRoute })
function DictsRoute() { const { view, sheet } = useDictsController(); return <><DictsPageView {...view} /><DictMutateSheet open={sheet.open} mode={sheet.mode} dict={sheet.dict} parent={sheet.parent} isPending={sheet.isSubmitting} onOpenChange={(open) => { if (!open) sheet.onClose() }} onSubmit={sheet.onSubmit} /></> }
