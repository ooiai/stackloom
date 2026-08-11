"use client"

import {
  RoleMutateBasicSection,
  RoleMutateDisplaySection,
  RoleMutateRouteSection,
} from "@/features/role-management/ui/role-mutate-sheet-sections"
import type { RoleMutateFormApi } from "@/features/role-management/model/use-role-mutate-form"
import { Checkbox } from "@ooiai/stackloom-ui/components/reui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ooiai/stackloom-ui/components/reui/select"
import { Textarea } from "@ooiai/stackloom-ui/components/reui/textarea"
import { LabelField } from "@ooiai/stackloom-ui/components/topui/label-field"
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@ooiai/stackloom-ui/components/ui/field"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { useI18n } from "@/shared/i18n/provider"

export function RoleMutateFormFields({
  form,
  parentLabel,
}: {
  form: RoleMutateFormApi
  parentLabel: string
}) {
  const { t } = useI18n()
  const statusLabelMap: Record<0 | 1, string> = {
    0: t("roles.status.disabled.label"),
    1: t("roles.status.active.label"),
  }

  return (
    <>
      <RoleMutateBasicSection>
        <Field className="sm:col-span-2">
          <FieldLabel>{t("roles.form.parent.label")}</FieldLabel>
          <FieldContent>
            <Input value={parentLabel} disabled />
          </FieldContent>
        </Field>

        <form.Field name="name">
          {(field) => (
            <LabelField
              label={t("roles.form.name.label")}
              htmlFor={field.name}
              error={
                field.state.meta.isTouched && !field.state.meta.isValid ? (
                  <FieldError errors={field.state.meta.errors} />
                ) : null
              }
            >
              <Input
                id={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder={t("roles.form.name.placeholder")}
              />
            </LabelField>
          )}
        </form.Field>

        <form.Field name="code">
          {(field) => (
            <LabelField
              label={t("roles.form.code.label")}
              htmlFor={field.name}
              error={
                field.state.meta.isTouched && !field.state.meta.isValid ? (
                  <FieldError errors={field.state.meta.errors} />
                ) : null
              }
            >
              <Input
                id={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder={t("roles.form.code.placeholder")}
              />
            </LabelField>
          )}
        </form.Field>
      </RoleMutateBasicSection>

      <RoleMutateRouteSection>
        <form.Field name="description">
          {(field) => (
            <LabelField
              label={t("roles.form.description.label")}
              htmlFor={field.name}
              error={
                field.state.meta.isTouched && !field.state.meta.isValid ? (
                  <FieldError errors={field.state.meta.errors} />
                ) : null
              }
            >
              <Textarea
                id={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                rows={4}
                placeholder={t("roles.form.description.placeholder")}
              />
            </LabelField>
          )}
        </form.Field>
      </RoleMutateRouteSection>

      <RoleMutateDisplaySection>
        <form.Field name="sort">
          {(field) => (
            <LabelField label={t("roles.form.sort.label")} htmlFor={field.name}>
              <Input
                id={field.name}
                type="number"
                min={0}
                max={9999}
                value={String(field.state.value)}
                onBlur={field.handleBlur}
                onChange={(event) =>
                  field.handleChange(Number(event.target.value || "0"))
                }
              />
            </LabelField>
          )}
        </form.Field>

        <form.Field name="status">
          {(field) => (
            <Field>
              <FieldLabel>{t("roles.form.status.label")}</FieldLabel>
              <FieldContent>
                <Select
                  value={String(field.state.value)}
                  onValueChange={(value) =>
                    field.handleChange(Number(value) as 0 | 1)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {statusLabelMap[field.state.value]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">
                      {t("roles.status.active.label")}
                    </SelectItem>
                    <SelectItem value="0">
                      {t("roles.status.disabled.label")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FieldContent>
            </Field>
          )}
        </form.Field>

        <form.Field name="is_builtin">
          {(field) => (
            <Field orientation="horizontal">
              <Checkbox
                checked={field.state.value}
                onCheckedChange={(checked) =>
                  field.handleChange(Boolean(checked))
                }
              />
              <FieldContent>
                <FieldLabel>{t("roles.form.isBuiltin.label")}</FieldLabel>
              </FieldContent>
            </Field>
          )}
        </form.Field>
      </RoleMutateDisplaySection>
    </>
  )
}
