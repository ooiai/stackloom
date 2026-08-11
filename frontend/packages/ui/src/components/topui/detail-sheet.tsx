import type { ReactNode } from "react"

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../ui/sheet"

export interface DetailSheetField {
  label: string
  value: ReactNode
}

export interface DetailSheetJsonSection {
  title: string
  value: unknown
}

export interface DetailSheetProps {
  open: boolean
  title: string
  description: string
  fields: DetailSheetField[]
  jsonSections?: DetailSheetJsonSection[]
  onOpenChange: (open: boolean) => void
}

function formatJson(value: unknown) {
  if (value == null) return "-"
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  return JSON.stringify(value, null, 2)
}

export function DetailSheet({
  open,
  title,
  description,
  fields,
  jsonSections = [],
  onOpenChange,
}: DetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-3xl">
        <SheetHeader className="border-b border-border/60 px-5 py-4">
          <SheetTitle className="text-lg font-semibold tracking-tight">
            {title}
          </SheetTitle>
          <SheetDescription className="max-w-2xl text-sm leading-6">
            {description}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 overflow-y-auto px-5 py-5">
          <section className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div
                key={field.label}
                className="space-y-1 rounded-xl border border-border/60 bg-muted/20 p-3"
              >
                <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {field.label}
                </p>
                <div className="text-sm leading-6 break-all text-foreground">
                  {field.value}
                </div>
              </div>
            ))}
          </section>

          {jsonSections.map((section) => (
            <section key={section.title} className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">
                {section.title}
              </h3>
              <pre className="overflow-x-auto rounded-xl border border-border/60 bg-muted/20 p-4 text-xs leading-6 text-foreground">
                {formatJson(section.value)}
              </pre>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
