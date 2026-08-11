import path from "node:path"
import { describe, expect, it } from "vitest"

import { findBoundaryViolations } from "./check-boundaries.mjs"

const fixtures = path.resolve(process.cwd(), "test-fixtures/boundaries")

describe("UI boundary checker", () => {
  it("accepts package-local and external presentation imports", async () => {
    const violations = await findBoundaryViolations([
      path.join(fixtures, "valid.ts"),
    ])

    expect(violations).toEqual([])
  })

  it("rejects application aliases and framework/business imports", async () => {
    const violations = await findBoundaryViolations([
      path.join(fixtures, "invalid.ts"),
    ])

    expect(violations.map(({ specifier }) => specifier)).toEqual([
      "@/lib/aws",
      "next/image",
      "@tanstack/react-query",
    ])
  })
})
