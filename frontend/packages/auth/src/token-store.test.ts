import assert from "node:assert/strict"
import test from "node:test"

import {
  getStorageItem,
  setStorageItem,
} from "@ooiai/stackloom-toolkit/persisted-state"
import { md5Encode } from "@ooiai/stackloom-toolkit/persisted-state/storage-cipher"

import {
  createAuthClientProfile,
  STACKLOOM_H5_AUTH_PROFILE,
  STACKLOOM_WEB_AUTH_PROFILE,
} from "./client-profile.ts"
import { createBrowserTokenStore } from "./token-store.ts"
import { createSessionStore } from "./session-store.ts"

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
    value: { localStorage: storage, sessionStorage: new MemoryStorage() },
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

const webToken = {
  access_token: "web-access",
  expires_at: 900,
  refresh_token: "web-refresh",
  refresh_expires_at: 1_296_000,
}

const h5Token = {
  access_token: "h5-access",
  expires_at: 900,
  refresh_token: "h5-refresh",
  refresh_expires_at: 1_296_000,
}

test("identity changes invalidate old refreshes, but normal refresh preserves the cache version", () => {
  withWindow(() => {
    const store = createSessionStore(STACKLOOM_WEB_AUTH_PROFILE)
    let notifications = 0
    const unsubscribe = store.subscribe(() => { notifications += 1 })
    store.set(webToken)
    const firstVersion = store.getVersion()
    assert.equal(store.refresh({ ...webToken, access_token: "refreshed" }, firstVersion), true)
    assert.equal(store.getVersion(), firstVersion)
    assert.equal(notifications, 1)
    store.set({ ...webToken, access_token: "other-account" })
    assert.equal(store.refresh(webToken, firstVersion), false)
    assert.equal(store.get()?.access_token, "other-account")
    store.clear()
    assert.equal(store.get(), null)
    assert.equal(store.refresh(webToken, firstVersion), false)
    assert.equal(notifications, 3)
    unsubscribe()
    store.clear()
    assert.equal(notifications, 3)
  })
})

test("Web and H5 never share token storage keys or values", () => {
  withWindow(() => {
    const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    const h5Store = createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)

    assert.notEqual(webStore.key, h5Store.key)
    assert.equal(webStore.key, "stackloom:web:token")
    assert.equal(h5Store.key, "stackloom:h5:token")

    webStore.set(webToken)
    assert.deepEqual(webStore.get(), webToken)
    assert.equal(h5Store.get(), null)

    h5Store.set(h5Token)
    assert.deepEqual(webStore.get(), webToken)
    assert.deepEqual(h5Store.get(), h5Token)
  })
})

test("a different prefix cannot read or clear legacy or StackLoom tokens", () => {
  withWindow(() => {
    const web = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    web.set(webToken)
    setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
    const other = createBrowserTokenStore(createAuthClientProfile("demo", "web"))
    assert.equal(other.get(), null)
    other.clear()
    assert.deepEqual(web.get(), webToken)
    assert.equal(getStorageItem("token"), JSON.stringify(webToken))
  })
})

test("only the Web store migrates the legacy token entry", () => {
  withWindow(() => {
    setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
    const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    const h5Store = createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)

    assert.equal(h5Store.get(), null)
    assert.equal(getStorageItem("token"), JSON.stringify(webToken))

    assert.deepEqual(webStore.get(), webToken)
    assert.equal(getStorageItem("token"), null)
    assert.equal(
      getStorageItem("stackloom:web:token"),
      JSON.stringify(webToken)
    )
  })
})

test("corrupt ciphertext returns null without migrating or deleting the legacy token", () => {
  withWindow((storage) => {
    const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
    storage.setItem(md5Encode(webStore.key), "corrupt-ciphertext")

    assert.equal(webStore.get(), null)
    assert.equal(getStorageItem("token"), JSON.stringify(webToken))
    assert.equal(storage.getItem(md5Encode(webStore.key)), "corrupt-ciphertext")
  })
})

test("malformed token JSON returns null without migrating or deleting the legacy token", () => {
  withWindow(() => {
    const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
    setStorageItem(webStore.key, "{not-json", webToken.refresh_expires_at)

    assert.equal(webStore.get(), null)
    assert.equal(getStorageItem("token"), JSON.stringify(webToken))
    assert.equal(getStorageItem(webStore.key), "{not-json")
  })
})

test("token values with invalid field types return null without legacy migration", () => {
  for (const [field, value] of [
    ["access_token", 1],
    ["expires_at", "900"],
    ["refresh_token", false],
    ["refresh_expires_at", "1296000"],
  ] as const) {
    withWindow(() => {
      const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
      const invalidToken = { ...webToken, [field]: value }
      setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
      setStorageItem(
        webStore.key,
        JSON.stringify(invalidToken),
        webToken.refresh_expires_at
      )

      assert.equal(webStore.get(), null, field)
      assert.equal(getStorageItem("token"), JSON.stringify(webToken), field)
      assert.equal(
        getStorageItem(webStore.key),
        JSON.stringify(invalidToken),
        field
      )
    })
  }
})

test("Web clear removes legacy storage while H5 clear leaves it untouched", () => {
  withWindow(() => {
    const webStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)
    const h5Store = createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)
    setStorageItem("token", JSON.stringify(webToken), webToken.refresh_expires_at)
    webStore.set(webToken)
    h5Store.set(h5Token)

    h5Store.clear()
    assert.equal(getStorageItem("token"), JSON.stringify(webToken))
    assert.deepEqual(webStore.get(), webToken)
    assert.equal(h5Store.get(), null)

    h5Store.set(h5Token)
    webStore.clear()
    assert.equal(getStorageItem("token"), null)
    assert.equal(webStore.get(), null)
    assert.deepEqual(h5Store.get(), h5Token)
  })
})

test("resume is tab-local, client-specific and consumed even on an identity mismatch", () => {
  withWindow(() => {
    const identity = { user_id: "001", tenant_id: "t1" }
    const path = "/account?tab=me#settings"
    const session = createSessionStore(STACKLOOM_WEB_AUTH_PROFILE)
    const h5 = createSessionStore(STACKLOOM_H5_AUTH_PROFILE)
    assert.equal(session.signinSearch(path).get("returnTo"), path)
    session.set(webToken, identity)
    session.refresh({ ...webToken, access_token: "new" }, session.getVersion())
    const reloaded = createSessionStore(STACKLOOM_WEB_AUTH_PROFILE)
    reloaded.clear()
    const query = reloaded.signinSearch(path)
    const resume = query.get("resume")!
    assert.ok(resume)
    assert.equal(query.has("returnTo"), false)
    assert.equal(h5.takeReturnTo(resume, identity), null)
    assert.equal(session.takeReturnTo("invalid", identity), null)
    assert.equal(session.takeReturnTo(resume, identity), path)
    assert.equal(session.takeReturnTo(resume, identity), null)

    for (const change of [{ user_id: "1" }, { tenant_id: "t2" }]) {
      const next = reloaded.signinSearch(path).get("resume")!
      assert.equal(session.takeReturnTo(next, { ...identity, ...change }), null)
      assert.equal(session.takeReturnTo(next, identity), null)
    }
  })
})

test("missing identity or a stale profile cannot make logout an anonymous deep link", () => {
  withWindow(() => {
    const session = createSessionStore(STACKLOOM_WEB_AUTH_PROFILE)
    const version = session.getVersion()
    session.set(webToken)
    session.rememberProfile({ id: "previous", tenant_id: "old" }, version)
    session.clear()
    assert.equal(session.signinSearch("/users").toString(), "")
  })
})
