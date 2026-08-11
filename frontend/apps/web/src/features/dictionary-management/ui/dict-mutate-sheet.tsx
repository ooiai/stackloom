"use client"

import { getDictDisplayName } from "@/features/dictionary-management/lib/dictionary.helpers"
import { useEffect, useMemo } from "react"

import { DictMutateFormFields } from "@/features/dictionary-management/ui/dict-mutate-form-fields"
import { useDictMutateForm } from "@/features/dictionary-management/model/use-dict-mutate-form"
import { DictMutateSheetHeader } from "@/features/dictionary-management/ui/dict-mutate-sheet-header"
import { DictMutateSheetFooter } from "@/features/dictionary-management/ui/dict-mutate-sheet-sections"
import { FieldGroup } from "@ooiai/stackloom-ui/components/ui/field"
import { Sheet, SheetContent, SheetFooter } from "@ooiai/stackloom-ui/components/ui/sheet"
import { useI18n } from "@/shared/i18n/provider"
import type {
  DictData,
  DictFormValues,
  DictMutateMode,
} from "@/features/dictionary-management/api/dictionary.contracts"

interface DictMutateSheetProps {
  open: boolean
  mode: DictMutateMode
  dict: DictData | null
  parent: DictData | null
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: DictFormValues) => Promise<void>
}

export function DictMutateSheet({
  open,
  mode,
  dict,
  parent,
  isPending,
  onOpenChange,
  onSubmit,
}: DictMutateSheetProps) {
  const { t } = useI18n()
  const header =
    mode === "create"
      ? {
          title: t("dicts.sheet.create.title"),
          description: t("dicts.sheet.create.description"),
          submitLabel: t("dicts.sheet.create.submit"),
        }
      : {
          title: t("dicts.sheet.update.title"),
          description: t("dicts.sheet.update.description"),
          submitLabel: t("dicts.sheet.update.submit"),
        }

  const parentLabel = useMemo(() => {
    if (!parent) {
      return t("dicts.rootLabel")
    }

    return getDictDisplayName(parent)
  }, [parent, t])
  const { defaultValues, form } = useDictMutateForm({
    mode,
    dict,
    parent,
    onSubmit,
  })

  useEffect(() => {
    if (!open) {
      return
    }

    form.reset(defaultValues)
  }, [defaultValues, form, open])

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      form.reset(defaultValues)
    }

    onOpenChange(nextOpen)
  }

  const handleCancel = () => {
    form.reset(defaultValues)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="w-full sm:max-w-xl">
        <DictMutateSheetHeader
          title={header.title}
          description={header.description}
        />

        <form
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <FieldGroup>
              <DictMutateFormFields
                form={form}
                mode={mode}
                hasParent={Boolean(parent)}
                parentLabel={parentLabel}
              />
            </FieldGroup>
          </div>

          <SheetFooter className="border-t border-border/60 px-5 py-4 sm:flex-row sm:justify-end">
            <DictMutateSheetFooter
              isBusy={isPending || form.state.isSubmitting}
              submitLabel={header.submitLabel}
              onCancel={handleCancel}
            />
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
