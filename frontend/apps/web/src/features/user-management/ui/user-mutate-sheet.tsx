"use client"

import { type ChangeEvent, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { FieldGroup } from "@ooiai/stackloom-ui/components/ui/field"
import { Sheet, SheetContent, SheetFooter } from "@ooiai/stackloom-ui/components/ui/sheet"
import { UserMutateFormFields } from "@/features/user-management/ui/user-mutate-form-fields"
import { UserMutateSheetHeader } from "@/features/user-management/ui/user-mutate-sheet-header"
import { useUserMutateForm } from "@/features/user-management/model/use-user-mutate-form"
import {
  UserMutateAvatarSection,
  UserMutateSheetFooter,
} from "@/features/user-management/ui/user-mutate-sheet-sections"
import { useAwsS3 } from "@/shared/api/object-storage/use-object-storage"
import {
  SINGLE_REQUEST_UPLOAD_PART_SIZE_BYTES,
  uploadAwsObject,
} from "@/shared/api/object-storage/object-ref"
import { OSS_ENUM } from "@/shared/config/enums"
import {
  AVATAR_IMAGE_COMPRESSION_OPTIONS,
  compressImageFile,
} from "@/shared/lib/image/image"
import { getUserDisplayName } from "@/features/user-management/lib/user.helpers"
import { useI18n } from "@/shared/i18n/provider"
import { objectStorageApi } from "@/shared/api/object-storage/object-storage.api"
import type {
  UserData,
  UserFormValues,
  UserMutateMode,
} from "@/features/user-management/api/user.contracts"

interface UserMutateSheetProps {
  open: boolean
  mode: UserMutateMode
  user: UserData | null
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: UserFormValues) => Promise<void>
}

interface UserMutateSheetHeader {
  title: string
  description: string
  submitLabel: string
}

export function UserMutateSheet({
  open,
  mode,
  user,
  isPending,
  onOpenChange,
  onSubmit,
}: UserMutateSheetProps) {
  const { t } = useI18n()
  const { uploadFile } = useAwsS3()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)

  const header: UserMutateSheetHeader =
    mode === "create"
      ? {
          title: t("users.sheet.create.title"),
          description: t("users.sheet.create.description"),
          submitLabel: t("users.sheet.create.submit"),
        }
      : {
          title: t("users.sheet.update.title"),
          description: t("users.sheet.update.description"),
          submitLabel: t("users.sheet.update.submit"),
        }
  const { defaultValues, form } = useUserMutateForm({ mode, user, onSubmit })

  const resetFormState = () => {
    form.reset(defaultValues)
    setIsUploadingAvatar(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      resetFormState()
    } else {
      setIsUploadingAvatar(false)
    }

    onOpenChange(nextOpen)
  }

  const handleCancel = () => {
    resetFormState()
    onOpenChange(false)
  }

  const handleAvatarFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ""

    if (!file) {
      return
    }

    if (!file.type.startsWith("image/")) {
      toast.error(t("users.toast.avatarInvalid"))
      return
    }

    try {
      setIsUploadingAvatar(true)
      const compressedFile = await compressImageFile(
        file,
        AVATAR_IMAGE_COMPRESSION_OPTIONS
      )
      const avatarUrl = await uploadAwsObject({
        file: compressedFile,
        folder: OSS_ENUM.IMAGES,
        uploadFile,
        getSts: () => objectStorageApi.getCredentials({}),
        uploadOptions: {
          partSizeBytes: SINGLE_REQUEST_UPLOAD_PART_SIZE_BYTES,
        },
      })
      form.setFieldValue("avatar_url", avatarUrl)
      form.setFieldMeta("avatar_url", (prev) => ({
        ...prev,
        errors: [],
        isTouched: true,
      }))
      toast.success(t("users.toast.avatarUploaded"))
    } catch (error) {
      console.error("[avatar upload]", error)
      toast.error(
        error instanceof Error
          ? error.message
          : t("users.toast.avatarUploadFailed")
      )
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const values = form.state.values
  const avatarLabel = useMemo(
    () =>
      getUserDisplayName({
        nickname: values.nickname,
        username: values.username || t("users.avatar.defaultName"),
      }) || t("users.avatar.defaultName"),
    [t, values.nickname, values.username]
  )

  const isBusy = isPending || isUploadingAvatar || form.state.isSubmitting

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="w-full sm:max-w-184">
        <UserMutateSheetHeader
          title={header.title}
          description={header.description}
        />

        <form
          className="flex flex-1 flex-col overflow-hidden"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <div className="flex-1 space-y-6 overflow-y-auto px-5 pt-2 pb-6">
            <UserMutateAvatarSection
              avatarLabel={avatarLabel}
              values={values}
              isUploadingAvatar={isUploadingAvatar}
              fileInputRef={fileInputRef}
              onAvatarFileChange={handleAvatarFileChange}
            />

            <FieldGroup>
              <UserMutateFormFields form={form} mode={mode} />
            </FieldGroup>
          </div>

          <SheetFooter className="border-t border-border/60 bg-muted/20 px-5 py-4">
            <UserMutateSheetFooter
              isBusy={isBusy}
              submitLabel={header.submitLabel}
              onCancel={handleCancel}
            />
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
