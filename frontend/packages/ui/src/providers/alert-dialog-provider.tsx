"use client"

import { cn } from "#lib/cn"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "#components/ui/alert-dialog"
import { LoaderCircle, Trash2Icon } from "lucide-react"
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
} from "react"

interface AlertDialogOptions {
  title?: string
  description?: string
  cancelText?: string
  confirmText?: string
  variant?: "default" | "destructive"
  size?: "default" | "sm"
  autoCloseOnConfirm?: boolean
  confirmLoading?: boolean
  confirmDisable?: boolean
  onConfirm?: () => Promise<void> | void
  onCancel?: () => Promise<void> | void
}

interface AlertDialogContextType {
  show: (options: AlertDialogOptions) => void
  close?: () => void
}

const AlertDialogContext = createContext<AlertDialogContextType | undefined>(
  undefined
)

export function AlertDialogProvider({
  children,
  defaultLabels,
}: {
  children: ReactNode
  defaultLabels: { cancel: string; confirm: string }
}) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<AlertDialogOptions>({})

  const show = useCallback((options: AlertDialogOptions) => {
    setOptions(options)
    setOpen(true)
  }, [])

  const close = useCallback(() => {
    setOpen(false)
  }, [])

  const handleConfirm = async () => {
    try {
      await options.onConfirm?.()
    } finally {
      if (options.autoCloseOnConfirm) {
        setOpen(false)
      }
    }
  }

  const handleCancel = async () => {
    try {
      await options.onCancel?.()
    } finally {
      setOpen(false)
    }
  }

  return (
    <AlertDialogContext.Provider value={{ show, close }}>
      {children}

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent
          size={
            options.size ||
            (options.variant === "destructive" ? "sm" : "default")
          }
        >
          <AlertDialogHeader>
            {options.variant === "destructive" && (
              <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
                <Trash2Icon />
              </AlertDialogMedia>
            )}
            <AlertDialogTitle>{options.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {options.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancel}>
              {options.cancelText || defaultLabels.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              variant={
                options.variant === "destructive" ? "destructive" : "default"
              }
              disabled={options.confirmDisable || options.confirmLoading}
              onClick={handleConfirm}
            >
              {options.confirmLoading ? (
                <>
                  <LoaderCircle
                    className={cn("animate-[spin_0.6s_linear_infinite]")}
                  />
                  <span style={{ marginLeft: 8 }}>
                    {options.confirmText || defaultLabels.confirm}
                  </span>
                </>
              ) : (
                options.confirmText || defaultLabels.confirm
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AlertDialogContext.Provider>
  )
}

export function useAlertDialog() {
  const context = useContext(AlertDialogContext)
  if (!context) {
    throw new Error("useAlertDialog must be used within an AlertDialogProvider")
  }
  return context
}
