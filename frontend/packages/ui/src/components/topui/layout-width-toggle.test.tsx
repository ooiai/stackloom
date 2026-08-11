import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { LayoutWidthToggle } from "./layout-width-toggle"

describe("LayoutWidthToggle", () => {
  it("uses the injected accessible label and requests the next mode", () => {
    const onModeChange = vi.fn()
    render(
      <LayoutWidthToggle
        mode="contained"
        label="Use full width"
        onModeChange={onModeChange}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Use full width" }))

    expect(onModeChange).toHaveBeenCalledWith("full")
  })
})
