import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { resolveReturnTo } from "./return-to.ts"

describe("resolveReturnTo", () => {
  it("keeps same-origin application paths", () => {
    assert.equal(resolveReturnTo("/notifications?filter=unread#latest"), "/notifications?filter=unread#latest")
    assert.equal(resolveReturnTo("/account/settings?tab=security#password"), "/account/settings?tab=security#password")
    assert.equal(resolveReturnTo("/notifications?next=%2Fsignin#latest"), "/notifications?next=%2Fsignin#latest")
  })

  it("rejects external, protocol-relative, backslash-normalized, and malformed values", () => {
    assert.equal(resolveReturnTo("https://example.test/account"), "/")
    assert.equal(resolveReturnTo("//example.test/account"), "/")
    assert.equal(resolveReturnTo("///example.test/account"), "/")
    assert.equal(resolveReturnTo("/\\evil.example"), "/")
    assert.equal(resolveReturnTo("/\\\\evil.example"), "/")
    assert.equal(resolveReturnTo("/%5Cevil.example"), "/")
    assert.equal(resolveReturnTo("/%5C%5Cevil.example"), "/")
    assert.equal(resolveReturnTo("/%2F%2Fevil.example"), "/")
    assert.equal(resolveReturnTo("/safe\u0000path"), "/")
    assert.equal(resolveReturnTo("/safe%0Apath"), "/")
    assert.equal(resolveReturnTo("%E0%A4%A"), "/")
  })

  it("rejects a signin return path that would create a redirect loop", () => {
    assert.equal(resolveReturnTo("/signin"), "/")
    assert.equal(resolveReturnTo("/%73ignin"), "/")
    assert.equal(resolveReturnTo("/%2573ignin"), "/")
    assert.equal(resolveReturnTo("/%73ignin%2F"), "/")
    assert.equal(resolveReturnTo("/%2573ignin%252F"), "/")
    assert.equal(resolveReturnTo("/signin?returnTo=%2Fsignin"), "/")
  })
})
