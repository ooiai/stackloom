import assert from "node:assert/strict"
import test from "node:test"

import { getNameAbbreviation } from "@ooiai/stackloom-toolkit/text"

test("preserves literal name abbreviation behavior", () => {
  assert.equal(getNameAbbreviation("alice"), "A")
  assert.equal(getNameAbbreviation("张三"), "张")
  assert.equal(getNameAbbreviation("9lives"), "")
  assert.equal(getNameAbbreviation(""), "")
})
