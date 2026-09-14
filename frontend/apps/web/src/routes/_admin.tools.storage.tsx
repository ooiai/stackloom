import { validateStringSearch } from "@/shared/routing/search"
import { createFileRoute } from "@tanstack/react-router"
import { StorageDetailSheet, StorageImagePreviewDialog, StoragePageContainer, useStorageController } from "@/features/storage-browser"
export const Route = createFileRoute("/_admin/tools/storage")({ validateSearch: validateStringSearch, component: StorageRoute })
function StorageRoute() { const { view, detail, imagePreview } = useStorageController(); return <><StoragePageContainer {...view} /><StorageDetailSheet open={detail.open} item={detail.item} onOpenChange={(open) => { if (!open) detail.onClose() }} /><StorageImagePreviewDialog open={imagePreview.open} item={imagePreview.item} signedUrl={imagePreview.signedUrl} onOpenChange={(open) => { if (!open) imagePreview.onClose() }} /></> }
