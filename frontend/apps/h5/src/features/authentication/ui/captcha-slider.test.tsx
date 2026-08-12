import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CaptchaSlider } from "./captcha-slider"

vi.mock("@ooiai/stackloom-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((complete) => {
    resolve = complete
  })
  return { promise, resolve }
}

function moveSlider(input: HTMLInputElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set
  valueSetter?.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

function completeSlider(input: HTMLInputElement) {
  moveSlider(input, "100")
}

describe("CaptchaSlider", () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT: boolean
    }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it("allows only one verification until the in-flight attempt settles", async () => {
    const first = deferred()
    const second = deferred()
    const onVerify = vi
      .fn<() => Promise<void>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)

    await act(async () => {
      root.render(<CaptchaSlider disabled={false} onVerify={onVerify} />)
    })
    const input = container.querySelector<HTMLInputElement>(
      '[data-testid="h5-captcha-slider"]',
    )
    expect(input).not.toBeNull()

    act(() => {
      completeSlider(input!)
      moveSlider(input!, "99")
      completeSlider(input!)
    })
    await act(async () => Promise.resolve())
    expect(onVerify).toHaveBeenCalledTimes(1)

    await act(async () => first.resolve())
    expect(input?.value).toBe("0")

    act(() => completeSlider(input!))
    await act(async () => Promise.resolve())
    expect(onVerify).toHaveBeenCalledTimes(2)
    await act(async () => second.resolve())
  })
})
