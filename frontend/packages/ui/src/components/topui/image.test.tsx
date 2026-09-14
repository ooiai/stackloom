import { createRef } from "react"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, expect, it, vi } from "vitest"
import { Image } from "./image"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it("forwards native props/ref/events, then resets failure on source changes", () => {
  const ref = createRef<HTMLImageElement>()
  const onLoad = vi.fn()
  const onError = vi.fn()
  const { container, rerender } = render(
    <Image
      ref={ref}
      src="/first.png"
      alt="Logo"
      width={48}
      height={48}
      className="original"
      onLoad={onLoad}
      onError={onError}
      fallback="Unavailable"
    />
  )
  const first = container.querySelector("img")!
  expect(ref.current).toBe(first)
  expect(first).toHaveClass("original")
  expect(container.firstChild).toHaveAttribute("data-image-state", "loading")
  fireEvent.load(first)
  expect(onLoad).toHaveBeenCalledOnce()
  fireEvent.error(first)
  expect(onError).toHaveBeenCalledOnce()
  expect(container.textContent).toBe("Unavailable")
  rerender(<Image ref={ref} src="/second.png" alt="Logo" />)
  const second = container.querySelector("img")!
  expect(second).not.toBe(first)
  expect(ref.current).toBe(second)
  expect(container.firstChild).toHaveAttribute("data-image-state", "loading")
  fireEvent.error(first)
  expect(container.firstChild).toHaveAttribute("data-image-state", "loading")
  fireEvent.load(second)
  expect(container.firstChild).toHaveAttribute("data-image-state", "loaded")
})

it("handles cached success and failure without waiting for another event", () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true)
  const width = vi
    .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
    .mockReturnValue(48)
  const { container, rerender } = render(<Image src="/cached.png" />)
  expect(container.firstChild).toHaveAttribute("data-image-state", "loaded")
  width.mockReturnValue(0)
  rerender(<Image src="/broken.png" />)
  expect(container.firstChild).toHaveAttribute("data-image-state", "error")
})

it("omits empty src and resets when srcSet changes", () => {
  const { container, rerender } = render(<Image src="" fallback="Missing" />)
  expect(container.querySelector("img")).not.toHaveAttribute("src")
  expect(container.textContent).toBe("Missing")
  // jsdom does not fetch srcSet; model a browser with an in-flight request.
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false)
  rerender(<Image srcSet="/small.png 1x" />)
  expect(container.firstChild).toHaveAttribute("data-image-state", "loading")
})

it("renders visible native images with dimensions on the server", () => {
  const html = renderToString(
    <Image src="/logo.png" width={48} height={48} alt="Logo" />
  )
  expect(html).toContain('width="48"')
  expect(html).toContain('height="48"')
  expect(html).not.toContain("visibility:hidden")
  expect(html).not.toContain('data-slot="skeleton"')
})
