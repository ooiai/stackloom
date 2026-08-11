import assert from "node:assert/strict"
import path from "node:path"
import { describe, it } from "node:test"

import { findArchitectureViolations } from "./check-architecture.mjs"

const sourceRoot = path.join(process.cwd(), "src")

function sourceFile(logicalPath, source) {
  return {
    path: path.join(sourceRoot, logicalPath),
    logicalPath: path.join(sourceRoot, logicalPath),
    source,
  }
}

function reasonsFor(files) {
  return findArchitectureViolations(files).map(({ reason }) => reason)
}

describe("application architecture boundaries", () => {
  it("rejects imports from a lower layer into an upper layer", () => {
    const reasons = reasonsFor([
      sourceFile("features/search/model/use-search.ts", 'import { Header } from "@/widgets/header"'),
    ])

    assert.ok(reasons.includes("feature imports upward layer widgets"))
  })

  it("rejects imports between slices in the same isolated layer", () => {
    const reasons = reasonsFor([
      sourceFile("entities/order/model/order.ts", 'import type { Account } from "@/entities/account"'),
    ])

    assert.ok(reasons.includes("entity order imports entity account"))
  })

  it("rejects cross-slice deep imports that bypass a public index", () => {
    const reasons = reasonsFor([
      sourceFile("routes/search.tsx", 'import { SearchPage } from "@/features/search/ui/search-page"'),
    ])

    assert.ok(reasons.includes("external import bypasses feature search public API"))
  })

  it("requires a public index when another layer consumes a slice", () => {
    const reasons = reasonsFor([
      sourceFile("routes/search.tsx", 'import { SearchPage } from "@/features/search"'),
      sourceFile("features/search/ui/search-page.tsx", "export const SearchPage = null"),
    ])

    assert.ok(reasons.includes("feature search has external consumers but no public index"))
  })

  it("allows legal downward imports through public APIs", () => {
    const reasons = reasonsFor([
      sourceFile("routes/search.tsx", 'import { SearchWidget } from "@/widgets/search"'),
      sourceFile("widgets/search/index.ts", 'export { SearchWidget } from "./ui/search-widget"'),
      sourceFile("widgets/search/ui/search-widget.tsx", 'import { RunSearch } from "@/features/search"'),
      sourceFile("features/search/index.ts", 'export { RunSearch } from "./ui/run-search"'),
      sourceFile("features/search/ui/run-search.tsx", 'import type { Account } from "@/entities/account"'),
      sourceFile("entities/account/index.ts", 'export type { Account } from "./model/account"'),
      sourceFile("entities/account/model/account.ts", 'import { formatName } from "@/shared/lib/name"'),
      sourceFile("shared/lib/name.ts", 'export const formatName = (value) => value'),
    ])

    assert.deepEqual(reasons, [])
  })
})
