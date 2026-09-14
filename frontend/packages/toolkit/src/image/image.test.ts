import assert from "node:assert/strict"
import test from "node:test"
import { compressImageFile } from "@ooiai/stackloom-toolkit/image"

test("image decode failure releases its object URL and preserves rejection", async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "Image")
  class BrokenImage {
    onerror?: () => void
    set src(_value: string) { queueMicrotask(() => this.onerror?.()) }
  }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: BrokenImage })
  const release = t.mock.method(URL, "revokeObjectURL", () => {})
  const create = t.mock.method(URL, "createObjectURL", () => "blob:fixture")
  try {
    await assert.rejects(compressImageFile(new File(["bad"], "bad.png"), { maxDimension: 512 }), /Unable to load image/)
    assert.equal(create.mock.callCount(), 1)
    assert.equal(release.mock.callCount(), 1)
    assert.deepEqual(release.mock.calls[0].arguments, ["blob:fixture"])
  } finally {
    if (previous) Object.defineProperty(globalThis, "Image", previous)
    else Reflect.deleteProperty(globalThis, "Image")
  }
})
