import { validateStringSearch } from "@/shared/routing/search"
import { createFileRoute } from "@tanstack/react-router"
import { StoragePage } from "@/features/storage-browser"
export const Route = createFileRoute("/_admin/tools/storage")({
  validateSearch: validateStringSearch,
  component: StoragePage,
})
