import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, it } from "node:test"

import {
  STACKLOOM_H5_AUTH_PROFILE,
  STACKLOOM_WEB_AUTH_PROFILE,
} from "@ooiai/stackloom-auth/client-profile"
import { createBrowserTokenStore } from "@ooiai/stackloom-auth/token-store"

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

describe("H5 logout transition", () => {
  it("does not clear or redirect an identity established while logout was pending", async () => {
    const { executeH5Logout } = await import("./account.helpers.ts")
    const pending = Promise.withResolvers<void>()
    let current = true
    let cleared = false
    let navigated = false
    const result = executeH5Logout({
      logoutRemote: () => pending.promise,
      clearSession: () => { cleared = true },
      navigateToSignin: () => { navigated = true },
      isCurrentSession: () => current,
    })
    current = false
    pending.resolve()
    await result
    assert.equal(cleared, false)
    assert.equal(navigated, false)
  })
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

  for (const remoteResult of ["success", "failure"] as const) {
    it(`clears only H5 and enters signin after remote ${remoteResult}`, async () => {
      const { executeH5Logout } = await import("./account.helpers.ts")
      const h5Session = createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)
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
      let destination = ""

      h5Session.set(h5Token)
      webSession.set(webToken)
      const transition = executeH5Logout({
        clearSession: () => h5Session.clear(),
        logoutRemote: async () => {
          if (remoteResult === "failure") throw new Error("offline")
        },
        navigateToSignin: () => {
          destination = "/signin"
        },
      })
      if (remoteResult === "failure") {
        await assert.rejects(transition, /offline/)
      } else {
        await transition
      }

      assert.equal(h5Session.get(), null)
      assert.deepEqual(webSession.get(), webToken)
      assert.equal(destination, "/signin")
    })
  }
})
