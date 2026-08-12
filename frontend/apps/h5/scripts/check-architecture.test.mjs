import assert from "node:assert/strict"
import path from "node:path"
import { describe, it } from "node:test"

import { findArchitectureViolations } from "./check-architecture.mjs"

const appRoot = path.resolve(import.meta.dirname, "..")
const sourceRoot = path.join(appRoot, "src")

function sourceFile(logicalPath, source) {
  const absolutePath = path.join(sourceRoot, logicalPath)
  return { path: absolutePath, logicalPath: absolutePath, source }
}

function rulesFor(files) {
  return findArchitectureViolations(files).map(({ rule }) => rule)
}

describe("H5 application architecture boundaries", () => {
  it("rejects upward FSD imports", () => {
    assert.ok(
      rulesFor([
        sourceFile(
          "shared/example.ts",
          'import { routeValue } from "@/routes/example"',
        ),
      ]).includes("upward-layer-import"),
    )
  })

  it("rejects imports from the Web application", () => {
    assert.ok(
      rulesFor([
        sourceFile(
          "shared/example.ts",
          'import "../../../web/src/shared/config/runtime-config"',
        ),
      ]).includes("cross-app-import"),
    )
  })

  it("allows legal downward imports through a public API", () => {
    assert.deepEqual(
      rulesFor([
        sourceFile("routes/index.tsx", 'import { MobileShell } from "@/widgets/mobile-shell"'),
        sourceFile("widgets/mobile-shell/index.ts", 'export { MobileShell } from "./ui/mobile-shell"'),
        sourceFile("widgets/mobile-shell/ui/mobile-shell.tsx", 'import { formatName } from "@/shared/lib/name"'),
        sourceFile("shared/lib/name.ts", "export const formatName = (value) => value"),
      ]),
      [],
    )
  })
})
