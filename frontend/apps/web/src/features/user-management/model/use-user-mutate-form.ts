"use client"

import { useMemo } from "react"

import { useForm } from "@tanstack/react-form"
import { getDefaultUserFormValues, getValidationSchema } from "@/features/user-management/lib/user.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type {
  UserData,
  UserFormValues,
  UserMutateMode,
} from "@/features/user-management/api/user.contracts"

export function useUserMutateForm({
  mode,
  user,
  onSubmit,
}: {
  mode: UserMutateMode
  user: UserData | null
  onSubmit: (values: UserFormValues) => Promise<void>
}) {
  const { t } = useI18n()
  const defaultValues = useMemo(() => getDefaultUserFormValues(user), [user])
  const schema = useMemo(() => getValidationSchema(mode, t), [mode, t])

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: schema,
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })

  return {
    defaultValues,
    form,
  }
}

export type UserMutateFormApi = ReturnType<typeof useUserMutateForm>["form"]
