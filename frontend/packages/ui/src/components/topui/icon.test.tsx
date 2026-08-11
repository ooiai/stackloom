import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { getIcon, Icon } from "./icon"

describe("Icon", () => {
  it("renders registered icons and exposes their constructors", () => {
    const { container } = render(<Icon name="Users" aria-label="users" />)

    expect(getIcon("Users")).toBeDefined()
    expect(container.querySelector("svg")).toBeInTheDocument()
    expect(screen.getByLabelText("users")).toBeInTheDocument()
  })

  it("renders the supplied fallback for unknown backend icon names", () => {
    render(
      <Icon
        name="UnknownBackendIcon"
        fallback={<span>fallback icon</span>}
      />
    )

    expect(getIcon("UnknownBackendIcon")).toBeUndefined()
    expect(screen.getByText("fallback icon")).toBeInTheDocument()
  })
})
