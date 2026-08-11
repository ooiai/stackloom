import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import PasswordStrengthInput, {
  type PasswordStrengthLabels,
} from "./password-strength-input"

const labels: PasswordStrengthLabels = {
  showPassword: "Show password",
  hidePassword: "Hide password",
  input: "Enter a password",
  weak: "Weak password",
  medium: "Medium password",
  strong: "Strong password",
  mustContain: "Must contain:",
  minLength: "At least 8 characters",
  number: "At least 1 number",
  lowercase: "At least 1 lowercase letter",
  uppercase: "At least 1 uppercase letter",
  requirementMet: "Requirement met",
  requirementNotMet: "Requirement not met",
  strengthAriaLabel: "Password strength",
  requirementsAriaLabel: "Password requirements",
}

describe("PasswordStrengthInput", () => {
  it("uses injected labels and toggles password visibility", () => {
    render(
      <PasswordStrengthInput
        labels={labels}
        value="Abc12345"
        onChange={vi.fn()}
      />
    )

    const input = screen.getByDisplayValue("Abc12345")
    expect(input).toHaveAttribute("type", "password")
    expect(screen.getByText("Strong password. Must contain:")).toBeVisible()
    expect(screen.getByText("At least 8 characters")).toBeVisible()

    fireEvent.click(screen.getByRole("button", { name: "Show password" }))

    expect(input).toHaveAttribute("type", "text")
    expect(
      screen.getByRole("button", { name: "Hide password" })
    ).toBeVisible()
  })
})
