import { render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { SpinnerOverlay } from "./spinner-overlay"

describe("SpinnerOverlay", () => {
  it("includes the spinner and delay in SSR HTML before effects can run", () => {
    const html = renderToString(<SpinnerOverlay visible delay={300} />)

    expect(html).toContain("<svg")
    expect(html).toContain("stackloom-spinner-overlay-enter 200ms ease-out 300ms both")
  })

  it("renders nothing when hidden, including during SSR", () => {
    expect(renderToString(<SpinnerOverlay />)).toBe("")
  })

  it("removes the overlay immediately when loading completes", () => {
    const { rerender } = render(
      <SpinnerOverlay visible delay={300} data-testid="loading" />
    )
    expect(screen.getByTestId("loading")).toBeInTheDocument()

    rerender(<SpinnerOverlay visible={false} delay={300} data-testid="loading" />)
    expect(screen.queryByTestId("loading")).not.toBeInTheDocument()
  })
})
