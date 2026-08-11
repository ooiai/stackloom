"use client"

import { Button } from "#components/ui/button"
import { cn } from "#lib/cn"
import { GalleryHorizontalIcon } from "lucide-react"

export type LayoutWidthMode = "contained" | "full"

interface LayoutWidthToggleProps {
  mode: LayoutWidthMode
  label: string
  onModeChange: (mode: LayoutWidthMode) => void
}

export function LayoutWidthToggle({
  mode,
  label,
  onModeChange,
}: LayoutWidthToggleProps) {
  const isFull = mode === "full"
  const nextMode: LayoutWidthMode = isFull ? "contained" : "full"

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn(
        "hidden md:inline-flex",
        isFull && "bg-accent text-foreground hover:bg-accent"
      )}
      aria-pressed={isFull}
      aria-label={label}
      title={label}
      onClick={() => onModeChange(nextMode)}
    >
      <GalleryHorizontalIcon className="size-4" />
      <span className="sr-only">{label}</span>
    </Button>
  )
}
