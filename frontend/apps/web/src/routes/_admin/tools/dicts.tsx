import { validateTreeSearch } from "@/shared/routing/tree-search"
import { createFileRoute } from "@tanstack/react-router"
import { DictsPage } from "@/features/dictionary-management"
export const Route = createFileRoute("/_admin/tools/dicts")({
  validateSearch: validateTreeSearch,
  component: DictsPage,
})
