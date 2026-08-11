import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const packageRoot = path.resolve(process.cwd())
const sourceRoot = path.join(packageRoot, "src")
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"])
const isolatedLayers = new Set(["widgets", "features", "entities"])
const layerRank = new Map([
  ["shared", 0],
  ["entities", 1],
  ["features", 2],
  ["widgets", 3],
  ["routes", 4],
  ["app", 5],
])
const singularLayer = {
  widgets: "widget",
  features: "feature",
  entities: "entity",
  routes: "route",
  shared: "shared",
  app: "app",
}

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

export function extractImports(source) {
  const imports = []
  const pattern =
    /(?:import|export)\s+(?:type\s+)?(?:[^"']*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g
  for (const match of source.matchAll(pattern)) {
    imports.push(match[1] ?? match[2])
  }
  return imports
}

function sourceInfo(file) {
  const segments = path.relative(sourceRoot, file).split(path.sep)
  const layer = segments[0] ?? ""
  return {
    layer,
    segments,
    slice: isolatedLayers.has(layer) ? (segments[1] ?? null) : null,
  }
}

function targetInfo(importer, specifier) {
  let targetPath
  let usesPublicAlias = false

  if (specifier.startsWith("@/")) {
    targetPath = path.join(sourceRoot, specifier.slice(2))
    usesPublicAlias = true
  } else if (specifier.startsWith(".")) {
    targetPath = path.resolve(path.dirname(importer), specifier)
  } else {
    return null
  }

  const info = sourceInfo(targetPath)
  return {
    ...info,
    targetPath,
    usesPublicAlias,
    isSlicePublicApi:
      usesPublicAlias &&
      isolatedLayers.has(info.layer) &&
      info.segments.length === 2,
  }
}

function isRootRouteAppComposition(importer, source, target) {
  return (
    source.layer === "routes" &&
    path.basename(importer, path.extname(importer)) === "__root" &&
    target.layer === "app"
  )
}

function publicIndexKeys(files) {
  const keys = new Set()
  for (const entry of files) {
    const info = sourceInfo(entry.logicalPath ?? entry.path ?? entry)
    if (
      isolatedLayers.has(info.layer) &&
      info.slice &&
      info.segments.length === 3 &&
      path.basename(info.segments[2], path.extname(info.segments[2])) === "index"
    ) {
      keys.add(`${info.layer}/${info.slice}`)
    }
  }
  return keys
}

export function findArchitectureViolations(files) {
  const violations = []
  const publicIndexes = publicIndexKeys(files)
  const missingPublicIndexes = new Set()

  for (const entry of files) {
    const file = entry.path ?? entry
    const logicalPath = entry.logicalPath ?? file
    const sourceInfoForFile = sourceInfo(logicalPath)
    const { layer } = sourceInfoForFile
    const source = entry.source ?? ""
    const imports = extractImports(source)

    if (/^(hooks|stores|types|lib|providers)$/.test(layer)) {
      violations.push({ file, reason: `legacy top-level bucket: ${layer}` })
    }

    for (const specifier of imports) {
      if (/^(next|next-intl|next-themes|nuqs)(?:\/|$)/.test(specifier)) {
        violations.push({ file, specifier, reason: "removed Next.js framework import" })
        continue
      }

      const target = targetInfo(logicalPath, specifier)
      if (!target || !layerRank.has(layer) || !layerRank.has(target.layer)) {
        continue
      }

      const sourceRank = layerRank.get(layer)
      const targetRank = layerRank.get(target.layer)
      if (
        targetRank > sourceRank &&
        !isRootRouteAppComposition(logicalPath, sourceInfoForFile, target)
      ) {
        violations.push({
          file,
          specifier,
          reason: `${singularLayer[layer]} imports upward layer ${target.layer}`,
        })
      }

      const crossesIsolatedSlice =
        isolatedLayers.has(target.layer) &&
        target.slice &&
        (layer !== target.layer || sourceInfoForFile.slice !== target.slice)

      if (
        layer === target.layer &&
        isolatedLayers.has(layer) &&
        sourceInfoForFile.slice &&
        target.slice &&
        sourceInfoForFile.slice !== target.slice
      ) {
        violations.push({
          file,
          specifier,
          reason: `${singularLayer[layer]} ${sourceInfoForFile.slice} imports ${singularLayer[target.layer]} ${target.slice}`,
        })
      }

      if (crossesIsolatedSlice && !target.isSlicePublicApi) {
        violations.push({
          file,
          specifier,
          reason: `external import bypasses ${singularLayer[target.layer]} ${target.slice} public API`,
        })
      }

      if (crossesIsolatedSlice) {
        const publicIndexKey = `${target.layer}/${target.slice}`
        const missingKey = `${file}:${publicIndexKey}`
        if (!publicIndexes.has(publicIndexKey) && !missingPublicIndexes.has(missingKey)) {
          missingPublicIndexes.add(missingKey)
          violations.push({
            file,
            specifier,
            reason: `${singularLayer[target.layer]} ${target.slice} has external consumers but no public index`,
          })
        }
      }
    }
  }

  return violations
}

async function readFiles(files) {
  return Promise.all(
    files.map(async (file) => {
      const source = await readFile(file, "utf8")
      return { path: file, source }
    })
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
  const files = await readFiles(await collectSourceFiles(sourceRoot))
  const violations = findArchitectureViolations(files)

  if (violations.length > 0) {
    for (const violation of violations) {
      console.error(
        `${path.relative(packageRoot, violation.file)}: ${violation.reason}${
          violation.specifier ? ` (${violation.specifier})` : ""
        }`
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
