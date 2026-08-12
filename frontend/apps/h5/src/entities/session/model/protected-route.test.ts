import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { resolveProtectedRoute } from "./protected-route.ts"

describe("H5 protected-route guard", () => {
  it("redirects an unauthenticated internal route to signin with its safe return path", () => {
    assert.deepEqual(
      resolveProtectedRoute({
        currentHref: "/notifications?filter=unread",
        hasSession: false,
      }),
      {
        search: { returnTo: "/notifications?filter=unread" },
        to: "/signin",
      },
    )
  })

  it("does not redirect an authenticated route", () => {
    assert.equal(
      resolveProtectedRoute({
        currentHref: "/notifications",
        hasSession: true,
      }),
      null,
    )
  })

  it("falls back to the application root for an unsafe return path", () => {
    assert.deepEqual(
      resolveProtectedRoute({
        currentHref: "https://malicious.example/signin",
        hasSession: false,
      }),
      { search: { returnTo: "/" }, to: "/signin" },
    )
  })
})
