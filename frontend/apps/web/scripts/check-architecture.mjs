import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

import {
  extractImports,
  findAppBoundaryViolationsInFiles,
  findWorkspaceAppBoundaryViolations,
} from "../../../scripts/check-app-boundaries.mjs"

const packageRoot = path.resolve(process.cwd())
const workspaceRoot = path.resolve(packageRoot, "../..")
const sourceRoot = path.join(packageRoot, "src")
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"])

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name)
      if (entry.isDirectory()) return collectSourceFiles(entryPath)
      return sourceExtensions.has(path.extname(entry.name)) ? [entryPath] : []
    }),
  )
  return nested.flat()
}

export { extractImports }

export function findArchitectureViolations(files) {
  return findAppBoundaryViolationsInFiles({
    appRoot: packageRoot,
    workspaceRoot,
    files,
  })
}

async function readFiles(files) {
  return Promise.all(
    files.map(async (file) => {
      const source = await readFile(file, "utf8")
      return { path: file, source }
    }),
  )
}

async function verifyNegativeFixtures() {
  const fixturesRoot = path.join(packageRoot, "scripts/fixtures/architecture")
  const fixtureFiles = await collectSourceFiles(fixturesRoot)
  const fixtures = await readFiles(fixtureFiles)
  for (const fixture of fixtures) {
    const name = path.basename(fixture.path)
    fixture.logicalPath =
      name.startsWith("feature-cross-import.")
        ? path.join(sourceRoot, "features/feature-a/public.ts")
        : name.startsWith("entity-upward-import.")
          ? path.join(sourceRoot, "entities/test/index.ts")
          : path.join(sourceRoot, "shared/test/index.ts")
  }
  const violations = findArchitectureViolations(fixtures)
  const expectedReasons = [
    "feature feature-a imports feature feature-b",
    "entity imports upward layer features",
    "shared imports upward layer routes",
  ]
  for (const reason of expectedReasons) {
    if (!violations.some((violation) => violation.reason === reason)) {
      throw new Error(`Architecture negative fixture did not fail: ${reason}`)
    }
  }
}

async function main() {
  await verifyNegativeFixtures()
  const violations = await findWorkspaceAppBoundaryViolations({ workspaceRoot })

  if (violations.length > 0) {
    for (const violation of violations) {
      console.error(
        `${path.relative(packageRoot, violation.file)}: ${violation.reason}${
          violation.specifier ? ` (${violation.specifier})` : ""
        }`,
      )
    }
    process.exitCode = 1
    return
  }

  console.log("Application architecture boundaries are valid.")
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main()
}
