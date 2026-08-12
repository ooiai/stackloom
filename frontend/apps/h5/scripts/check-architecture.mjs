import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

import {
  findAppBoundaryViolationsInFiles,
  findWorkspaceAppBoundaryViolations,
} from "../../../scripts/check-app-boundaries.mjs"

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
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

export function findArchitectureViolations(files) {
  return findAppBoundaryViolationsInFiles({
    appRoot: packageRoot,
    workspaceRoot,
    files,
  })
}

async function main() {
  const files = await collectSourceFiles(sourceRoot)
  const localFiles = await Promise.all(
    files.map(async (file) => ({ path: file, source: await readFile(file, "utf8") })),
  )
  const localViolations = findArchitectureViolations(localFiles)
  const workspaceViolations = await findWorkspaceAppBoundaryViolations({ workspaceRoot })
  const violations = [...localViolations, ...workspaceViolations].filter(
    (violation, index, all) =>
      all.findIndex(
        (entry) =>
          entry.file === violation.file &&
          entry.rule === violation.rule &&
          entry.specifier === violation.specifier,
      ) === index,
  )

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

  console.log("H5 application architecture boundaries are valid.")
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main()
}
