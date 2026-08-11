import { readdir, readFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import path from "node:path"

const packageRoot = path.resolve(process.cwd())
const sourceRoot = path.join(packageRoot, "src")
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"])
const forbiddenPackages = new Set([
  "axios",
  "next",
  "next-intl",
  "next-themes",
  "use-intl",
  "@tanstack/react-query",
  "@tanstack/react-router",
])

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name)
      if (entry.isDirectory()) return collectSourceFiles(entryPath)
      return sourceExtensions.has(path.extname(entry.name)) ? [entryPath] : []
    })
  )
  return nested.flat()
}

function extractImports(source) {
  const imports = []
  const importPattern =
    /(?:import|export)\s+(?:type\s+)?(?:[^"']*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g
  for (const match of source.matchAll(importPattern)) {
    imports.push(match[1] ?? match[2])
  }
  return imports
}

function isForbiddenImport(specifier) {
  if (specifier.startsWith("@/") || specifier.includes("apps/web")) return true
  return [...forbiddenPackages].some(
    (packageName) =>
      specifier === packageName || specifier.startsWith(`${packageName}/`)
  )
}

export async function findBoundaryViolations(files) {
  const sourceFiles = files ?? (await collectSourceFiles(sourceRoot))
  const violations = []

  for (const file of sourceFiles) {
    const source = await readFile(file, "utf8")
    for (const specifier of extractImports(source)) {
      if (isForbiddenImport(specifier)) {
        violations.push({ file, specifier })
      }
    }
  }

  return violations
}

async function main() {
  const violations = await findBoundaryViolations()
  if (violations.length === 0) {
    console.log("UI package boundaries are valid.")
    return
  }

  for (const violation of violations) {
    console.error(
      `${path.relative(packageRoot, violation.file)} imports forbidden ${violation.specifier}`
    )
  }
  process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  await main()
}
