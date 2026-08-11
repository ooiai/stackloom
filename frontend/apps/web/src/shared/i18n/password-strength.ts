import type { PasswordStrengthLabels } from "@ooiai/stackloom-ui/components/topui/password-strength-input"
import type { TranslateFn } from "@/shared/i18n/messages"

export function createPasswordStrengthLabels(
  t: TranslateFn
): PasswordStrengthLabels {
  return {
    showPassword: t("common.passwordStrength.showPassword"),
    hidePassword: t("common.passwordStrength.hidePassword"),
    input: t("common.passwordStrength.input"),
    weak: t("common.passwordStrength.weak"),
    medium: t("common.passwordStrength.medium"),
    strong: t("common.passwordStrength.strong"),
    mustContain: t("common.passwordStrength.mustContain"),
    minLength: t("common.passwordStrength.minLength"),
    number: t("common.passwordStrength.number"),
    lowercase: t("common.passwordStrength.lowercase"),
    uppercase: t("common.passwordStrength.uppercase"),
    requirementMet: t("common.passwordStrength.requirementMet"),
    requirementNotMet: t("common.passwordStrength.requirementNotMet"),
    strengthAriaLabel: t("common.passwordStrength.strengthAriaLabel"),
    requirementsAriaLabel: t(
      "common.passwordStrength.requirementsAriaLabel"
    ),
  }
}
