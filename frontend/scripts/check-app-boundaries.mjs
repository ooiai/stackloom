import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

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
  let entries
  try {
    entries = await readdir(directory, { withFileTypes: true })
  } catch (error) {
    if (error.code === "ENOENT") return []
    throw error
  }
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name)
      if (entry.isDirectory()) return collectSourceFiles(entryPath)
      return sourceExtensions.has(path.extname(entry.name)) ? [entryPath] : []
    }),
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

function isWithin(target, directory) {
  const relative = path.relative(directory, target)
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
}

function sourceInfo(sourceRoot, file) {
  const segments = path.relative(sourceRoot, file).split(path.sep)
  const layer = segments[0] ?? ""
  return {
    layer,
    segments,
    slice: isolatedLayers.has(layer) ? (segments[1] ?? null) : null,
  }
}

function targetInfo(sourceRoot, importer, specifier) {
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

  const info = sourceInfo(sourceRoot, targetPath)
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

function publicIndexKeys(sourceRoot, files) {
  const keys = new Set()
  for (const entry of files) {
    const info = sourceInfo(sourceRoot, entry.logicalPath ?? entry.path ?? entry)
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

export function findFsdViolations({ appRoot, files }) {
  const sourceRoot = path.join(appRoot, "src")
  const violations = []
  const publicIndexes = publicIndexKeys(sourceRoot, files)
  const missingPublicIndexes = new Set()

  for (const entry of files) {
    const file = entry.path ?? entry
    const logicalPath = entry.logicalPath ?? file
    const sourceInfoForFile = sourceInfo(sourceRoot, logicalPath)
    const { layer } = sourceInfoForFile
    const source = entry.source ?? ""
    const imports = extractImports(source)

    if (/^(hooks|stores|types|lib|providers)$/.test(layer)) {
      violations.push({ file, rule: "legacy-top-level-bucket", reason: `legacy top-level bucket: ${layer}` })
    }

    for (const specifier of imports) {
      if (/^(next|next-intl|next-themes|nuqs)(?:\/|$)/.test(specifier)) {
        violations.push({ file, specifier, rule: "removed-framework-import", reason: "removed Next.js framework import" })
        continue
      }

      const target = targetInfo(sourceRoot, logicalPath, specifier)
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
          rule: "upward-layer-import",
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
          rule: "cross-slice-import",
          reason: `${singularLayer[layer]} ${sourceInfoForFile.slice} imports ${singularLayer[target.layer]} ${target.slice}`,
        })
      }

      if (crossesIsolatedSlice && !target.isSlicePublicApi) {
        violations.push({
          file,
          specifier,
          rule: "slice-public-api-bypass",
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
            rule: "missing-slice-public-api",
            reason: `${singularLayer[target.layer]} ${target.slice} has external consumers but no public index`,
          })
        }
      }
    }
  }

  return violations
}

export function findAppBoundaryViolationsInFiles({ appRoot, workspaceRoot, files }) {
  const appDirectory = path.join(workspaceRoot, "apps")
  const appIsWorkspaceApplication = isWithin(appRoot, appDirectory)
  const violations = appIsWorkspaceApplication ? [...findFsdViolations({ appRoot, files })] : []

  for (const entry of files) {
    const file = entry.path ?? entry
    const source = entry.source ?? ""
    for (const specifier of extractImports(source)) {
      if (!appIsWorkspaceApplication && specifier.startsWith("@/")) {
        violations.push({
          file,
          specifier,
          rule: "package-app-import",
          reason: "workspace package imports an application alias",
        })
        continue
      }

      if (!specifier.startsWith(".")) {
        continue
      }

      const targetPath = path.resolve(path.dirname(file), specifier)
      if (!appIsWorkspaceApplication && isWithin(targetPath, appDirectory)) {
        violations.push({
          file,
          specifier,
          rule: "package-app-import",
          reason: "workspace package imports application source",
        })
        continue
      }

      if (!appIsWorkspaceApplication) {
        continue
      }

      if (isWithin(targetPath, appDirectory) && !isWithin(targetPath, appRoot)) {
        violations.push({
          file,
          specifier,
          rule: "cross-app-import",
          reason: "application imports another application",
        })
      }
    }
  }

  return violations
}

export async function findAppBoundaryViolations({ appRoot, workspaceRoot }) {
  const sourceRoot = path.join(appRoot, "src")
  const files = await Promise.all(
    (await collectSourceFiles(sourceRoot)).map(async (file) => ({
      path: file,
      source: await readFile(file, "utf8"),
    })),
  )
  return findAppBoundaryViolationsInFiles({ appRoot, workspaceRoot, files })
}

async function workspaceRoots(workspaceRoot) {
  const roots = await Promise.all(
    ["apps", "packages"].map(async (directory) => {
      const root = path.join(workspaceRoot, directory)
      const entries = await readdir(root, { withFileTypes: true })
      return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(root, entry.name))
    }),
  )
  return roots.flat()
}

export async function findWorkspaceAppBoundaryViolations({ workspaceRoot }) {
  return (
    await Promise.all(
      (await workspaceRoots(workspaceRoot)).map((appRoot) =>
        findAppBoundaryViolations({ appRoot, workspaceRoot }),
      ),
    )
  ).flat()
}

async function main() {
  const workspaceRoot = path.resolve(process.cwd())
  const violations = await findWorkspaceAppBoundaryViolations({ workspaceRoot })

  if (violations.length > 0) {
    for (const violation of violations) {
      console.error(
        `${path.relative(workspaceRoot, violation.file)}: ${violation.reason}${
          violation.specifier ? ` (${violation.specifier})` : ""
        }`,
      )
    }
    process.exitCode = 1
    return
  }

  console.log("Workspace application boundaries are valid.")
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main()
}
