import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, it } from "node:test"

import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import { createBrowserTokenStore } from "@ooiai/stackloom-auth/token-store"

import { h5Session } from "./h5-session.ts"

class MemoryStorage implements Storage {
  readonly values = new Map<string, string>()

  get length() {
    return this.values.size
  }

  clear() {
    this.values.clear()
  }

  getItem(key: string) {
    return this.values.get(key) ?? null
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null
  }

  removeItem(key: string) {
    this.values.delete(key)
  }

  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
}

const originalWindow = globalThis.window

describe("H5 session composition", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: new MemoryStorage() },
    })
  })

  afterEach(() => {
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, "window")
      return
    }
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    })
  })

  it("clears only H5 authentication and leaves the Web namespace unchanged", () => {
    const webSession = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    const h5Token = {
      access_token: "h5-access",
      expires_at: 10,
      refresh_token: "h5-refresh",
      refresh_expires_at: 20,
    }
    const webToken = {
      access_token: "web-access",
      expires_at: 30,
      refresh_token: "web-refresh",
      refresh_expires_at: 40,
    }

    h5Session.set(h5Token)
    webSession.set(webToken)
    h5Session.clear()

    assert.equal(h5Session.get(), null)
    assert.deepEqual(webSession.get(), webToken)
  })
})
