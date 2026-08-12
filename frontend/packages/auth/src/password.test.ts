import assert from "node:assert/strict"
import test from "node:test"

import { hashAuthPassword } from "./password.ts"

test("hashes a signin password with the backend-compatible double MD5 protocol", () => {
  assert.equal(
    hashAuthPassword("password123"),
    "9df7a7314e3884b26222e2ccd834aa24",
  )
})
