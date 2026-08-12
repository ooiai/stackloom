import assert from "node:assert/strict"
import test from "node:test"

import {
  readLocaleCookie,
  writeLocaleCookie,
  type LocaleCookiePolicy,
} from "./locale-cookie.ts"
import { createMessageLoader, translate } from "./messages.ts"

const webCookiePolicy: LocaleCookiePolicy = {
  name: "locale",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
}

function withDocumentCookie<T>(cookie: string, callback: () => T) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document")
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { cookie },
    writable: true,
  })

  try {
    return callback()
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, "document", descriptor)
    } else {
      delete (globalThis as { document?: Document }).document
    }
  }
}

test("loads only modules supplied by an application", async () => {
  const load = createMessageLoader({
    locales: ["zh-CN", "en-US"],
    defaultLocale: "zh-CN",
    loaders: {
      "zh-CN": { common: async () => ({ greeting: "你好" }) },
      "en-US": { common: async () => ({ greeting: "Hello" }) },
    },
  })

  assert.deepEqual(await load("en-US"), { common: { greeting: "Hello" } })
})

test("interpolates literal translation values", () => {
  assert.equal(
    translate({ greeting: "Hello {name}" }, "greeting", { name: "Ada" }),
    "Hello Ada"
  )
})

test("serializes an application-supplied locale cookie policy", () => {
  withDocumentCookie("", () => {
    writeLocaleCookie("zh-CN", webCookiePolicy)

    assert.equal(
      document.cookie,
      "locale=zh-CN; path=/; max-age=31536000; samesite=lax"
    )
  })
})

test("returns undefined for malformed percent-encoded locale cookies", () => {
  const malformedCookiePolicy = { ...webCookiePolicy, name: "app_locale" }

  withDocumentCookie("app_locale=%E0%A4%A", () => {
    assert.doesNotThrow(() => {
      assert.equal(readLocaleCookie(malformedCookiePolicy), undefined)
    })
  })
})
