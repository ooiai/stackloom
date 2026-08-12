import assert from "node:assert/strict"
import test from "node:test"

import {
  getStorageItem,
  removeStorageItem,
  setStorageItem,
  usePersistedState,
} from "@ooiai/stackloom-toolkit/persisted-state"

const LEGACY_STORAGE_KEY = "7e67f647830dcbbacc3d1549760e687a"
const LEGACY_CIPHERTEXT =
  "uIRM9NraK/YIa0LqqP/K11nCzgoDqUJ8lpvUdo6bpGQLbaQ8inyUVBROvoBc7DV69eFJTpZIrPXRrIoyXzacEmuFxcbEtxC6z6/SwGPM46Y="

class MemoryStorage {
  readonly values = new Map<string, string>()

  getItem(key: string) {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string) {
    this.values.set(key, value)
  }

  removeItem(key: string) {
    this.values.delete(key)
  }
}

function withWindow<T>(callback: (storage: MemoryStorage) => T) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window")
  const storage = new MemoryStorage()

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: storage },
  })

  try {
    return callback(storage)
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, "window", descriptor)
    } else {
      delete (globalThis as { window?: Window }).window
    }
  }
}

function withDateNow<T>(
  initialNow: number,
  callback: (setNow: (nextNow: number) => void) => T
) {
  const descriptor = Object.getOwnPropertyDescriptor(Date, "now")
  let now = initialNow

  Object.defineProperty(Date, "now", {
    configurable: true,
    value: () => now,
  })

  try {
    return callback((nextNow) => {
      now = nextNow
    })
  } finally {
    if (descriptor) {
      Object.defineProperty(Date, "now", descriptor)
    }
  }
}

test("reads a fixed pre-migration Web localStorage entry", () => {
  withWindow((storage) => {
    storage.setItem(LEGACY_STORAGE_KEY, LEGACY_CIPHERTEXT)

    assert.deepEqual(getStorageItem("legacy/web-session"), {
      token: "legacy-fixed",
    })
  })
})

test("isolates namespace-like keys", () => {
  withWindow(() => {
    setStorageItem("web/preferences", { mode: "compact" })
    setStorageItem("h5/preferences", { mode: "comfortable" })

    assert.deepEqual(getStorageItem("web/preferences"), { mode: "compact" })
    assert.deepEqual(getStorageItem("h5/preferences"), { mode: "comfortable" })

    removeStorageItem("web/preferences")
    assert.equal(getStorageItem("web/preferences"), null)
    assert.deepEqual(getStorageItem("h5/preferences"), { mode: "comfortable" })
  })
})

test("preserves zero and non-zero expiry boundaries", () => {
  withWindow(() => {
    withDateNow(10_000, (setNow) => {
      const persisted = usePersistedState<{ token: string }>("legacy/expiry")

      persisted.setItem({ token: "zero" })
      assert.equal(persisted.expire(), true)

      persisted.setItem({ token: "timed" }, 100)
      setNow(10_099)
      assert.equal(persisted.expire(), false)
      setNow(10_100)
      assert.equal(persisted.expire(), true)
    })
  })
})
