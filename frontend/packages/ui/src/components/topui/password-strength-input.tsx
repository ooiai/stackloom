"use client"

import { Button } from "#components/ui/button"
import { Input } from "#components/ui/input"
import { CheckIcon, EyeIcon, EyeOffIcon, XIcon } from "lucide-react"
import {
  forwardRef,
  useId,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
} from "react"

export interface PasswordStrengthLabels {
  showPassword: string
  hidePassword: string
  input: string
  weak: string
  medium: string
  strong: string
  mustContain: string
  minLength: string
  number: string
  lowercase: string
  uppercase: string
  requirementMet: string
  requirementNotMet: string
  strengthAriaLabel: string
  requirementsAriaLabel: string
}

export interface PasswordStrengthInputProps
  extends ComponentPropsWithoutRef<"input"> {
  labels: PasswordStrengthLabels
}

const PasswordStrengthInput = forwardRef<
  HTMLInputElement,
  PasswordStrengthInputProps
>(({ labels, value, disabled, ...props }, ref) => {
  const generatedId = useId()
  const inputId = props.id ?? generatedId
  const [isVisible, setIsVisible] = useState(false)
  const password = typeof value === "string" ? value : String(value ?? "")

  const strength = useMemo(
    () =>
      [
        { regex: /.{8,}/, text: labels.minLength },
        { regex: /[0-9]/, text: labels.number },
        { regex: /[a-z]/, text: labels.lowercase },
        { regex: /[A-Z]/, text: labels.uppercase },
      ].map((requirement) => ({
        met: requirement.regex.test(password),
        text: requirement.text,
      })),
    [
      labels.lowercase,
      labels.minLength,
      labels.number,
      labels.uppercase,
      password,
    ]
  )
  const strengthScore = strength.filter((requirement) => requirement.met).length

  const strengthColor =
    strengthScore === 0
      ? "bg-border"
      : strengthScore <= 1
        ? "bg-red-500"
        : strengthScore <= 2
          ? "bg-orange-500"
          : strengthScore === 3
            ? "bg-amber-500"
            : "bg-emerald-500"
  const strengthText =
    strengthScore === 0
      ? labels.input
      : strengthScore <= 2
        ? labels.weak
        : strengthScore === 3
          ? labels.medium
          : labels.strong

  return (
    <div>
      <div className="*:not-first:mt-2">
        <div className="relative">
          <Input
            {...props}
            id={inputId}
            className="pe-9"
            type={isVisible ? "text" : "password"}
            value={value}
            disabled={disabled}
            aria-describedby={`${inputId}-description`}
            ref={ref}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute inset-y-0 inset-e-0 h-full w-9 rounded-e-md rounded-s-none px-0 text-muted-foreground/80 hover:bg-transparent hover:text-foreground focus:z-10"
            type="button"
            onClick={() => setIsVisible((current) => !current)}
            aria-label={isVisible ? labels.hidePassword : labels.showPassword}
            aria-pressed={isVisible}
            aria-controls={inputId}
          >
            {isVisible ? (
              <EyeOffIcon size={16} aria-hidden="true" />
            ) : (
              <EyeIcon size={16} aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {password ? (
        <>
          <div
            className="mt-3 mb-4 h-1 w-full overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-valuenow={strengthScore}
            aria-valuemin={0}
            aria-valuemax={4}
            aria-label={labels.strengthAriaLabel}
            hidden={disabled}
          >
            <div
              className={`h-full ${strengthColor} transition-all duration-500 ease-out`}
              style={{ width: `${(strengthScore / 4) * 100}%` }}
            />
          </div>

          <p
            id={`${inputId}-description`}
            className="mb-2 text-sm font-medium text-foreground"
            hidden={disabled}
          >
            {strengthText}. {labels.mustContain}
          </p>

          <ul
            className="space-y-1.5"
            aria-label={labels.requirementsAriaLabel}
            hidden={disabled}
          >
            {strength.map((requirement) => (
              <li key={requirement.text} className="flex items-center gap-2">
                {requirement.met ? (
                  <CheckIcon
                    size={16}
                    className="text-emerald-500"
                    aria-hidden="true"
                  />
                ) : (
                  <XIcon
                    size={16}
                    className="text-muted-foreground/80"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`text-xs ${requirement.met ? "text-emerald-600" : "text-muted-foreground"}`}
                >
                  {requirement.text}
                  <span className="sr-only">
                    {requirement.met
                      ? ` - ${labels.requirementMet}`
                      : ` - ${labels.requirementNotMet}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
})

PasswordStrengthInput.displayName = "PasswordStrengthInput"

export default PasswordStrengthInput
