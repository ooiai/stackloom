import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { hydrateRoot } from "react-dom/client"
import { beforeEach, describe, expect, it } from "vitest"

import { ThemeProvider, useTheme } from "./theme-provider"

function ThemeProbe() {
  const { setTheme, theme } = useTheme()

  return (
    <button type="button" onClick={() => setTheme("dark")}>
      {theme}
    </button>
  )
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    document.documentElement.className = ""
    document.documentElement.style.colorScheme = ""
    window.localStorage.clear()
  })

  it("applies the stored theme and persists an interaction change", async () => {
    window.localStorage.setItem("theme", "light")
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    await waitFor(() => {
      expect(document.documentElement).toHaveClass("light")
    })
    expect(document.documentElement.style.colorScheme).toBe("light")

    fireEvent.click(screen.getByRole("button", { name: "light" }))

    expect(document.documentElement).toHaveClass("dark")
    expect(document.documentElement).not.toHaveClass("light")
    expect(document.documentElement.style.colorScheme).toBe("dark")
    expect(window.localStorage.getItem("theme")).toBe("dark")
  })

  it("lets a stored light theme override a dark default", async () => {
    window.localStorage.setItem("theme", "light")
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeProbe />
      </ThemeProvider>,
    )

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "light" })).toBeInTheDocument()
    })
    expect(document.documentElement).toHaveClass("light")
    expect(document.documentElement).not.toHaveClass("dark")
    expect(document.documentElement.style.colorScheme).toBe("light")
  })

  it("keeps the server and first client render equal before applying a stored dark theme", async () => {
    const browserWindow = globalThis.window
    Reflect.deleteProperty(globalThis, "window")
    const html = renderToString(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: browserWindow,
    })
    window.localStorage.setItem("theme", "dark")
    const container = document.createElement("div")
    container.innerHTML = html
    document.body.appendChild(container)
    const hydrationErrors: unknown[][] = []

    const root = hydrateRoot(
      container,
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
      { onRecoverableError: (...args) => hydrationErrors.push(args) },
    )

    await waitFor(() => expect(container).toHaveTextContent("dark"))
    expect(hydrationErrors).toEqual([])
    root.unmount()
    container.remove()
  })
})
