import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "#lib/cn"

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
} from "#components/ui/dialog"
// Preserve existing typography; the vendor Title adds its own font and line height.
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

// Keep portal and popup separate for existing nested dialogs and custom close controls.
// Application composition stays outside the protected vendor component directories.
export function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/20 backdrop-blur-xs",
        className
      )}
      {...props}
    />
  )
}

export function DialogPopup({
  className,
  ...props
}: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Popup
      data-slot="dialog-popup"
      className={cn(
        "fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 border border-border/70 bg-background shadow-2xl outline-none",
        className
      )}
      {...props}
    />
  )
}
