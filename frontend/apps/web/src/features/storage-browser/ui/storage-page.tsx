import { StorageDetailSheet } from "./storage-detail-sheet"
import { StorageImagePreviewDialog } from "./storage-image-preview-dialog"
import { StoragePageContainer } from "./storage-page-container"
import { useStorageController } from "../model/use-storage-controller"

export function StoragePage() {
  const { view, detail, imagePreview } = useStorageController()
  return (
    <>
      <StoragePageContainer {...view} />
      <StorageDetailSheet
        open={detail.open}
        item={detail.item}
        onOpenChange={(open) => {
          if (!open) detail.onClose()
        }}
      />
      <StorageImagePreviewDialog
        open={imagePreview.open}
        item={imagePreview.item}
        signedUrl={imagePreview.signedUrl}
        onOpenChange={(open) => {
          if (!open) imagePreview.onClose()
        }}
      />
    </>
  )
}
