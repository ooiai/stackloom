import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(projectRoot, "app")
const startRoutesRoot = path.join(projectRoot, "src/routes")
const manifestPath = path.join(projectRoot, "route-manifest.json")

async function collectPageFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const absolutePath = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        return collectPageFiles(absolutePath)
      }
      return entry.isFile() && entry.name === "page.tsx" ? [absolutePath] : []
    })
  )

  return nested.flat()
}

function pageFileToUrl(file) {
  const directory = path.relative(appRoot, path.dirname(file))
  const segments = directory
    .split(path.sep)
    .filter(Boolean)
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))

  return segments.length ? `/${segments.join("/")}` : "/"
}

async function collectStartRouteFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const absolutePath = path.join(directory, entry.name)
      if (entry.isDirectory()) return collectStartRouteFiles(absolutePath)
      return entry.isFile() && entry.name.endsWith(".tsx") ? [absolutePath] : []
    })
  )

  return nested.flat()
}

function startRouteFileToUrl(file) {
  const name = path.basename(file, ".tsx")
  if (name === "__root" || /^_(auth|admin|member)$/.test(name)) return null
  if (name === "index") return "/"

  const segments = name.split(".")
  if (segments[0]?.startsWith("_")) segments.shift()

  return `/${segments.join("/")}`
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"))
const expectedRoutes = manifest.map(({ url }) => url).sort()
let pageFiles = []
try {
  pageFiles = await collectPageFiles(appRoot)
} catch (error) {
  if (error?.code !== "ENOENT") throw error
}
const actualRoutes = pageFiles.map(pageFileToUrl).sort()
const startRouteFiles = await collectStartRouteFiles(startRoutesRoot)
const startRoutes = startRouteFiles
  .map(startRouteFileToUrl)
  .filter(Boolean)
  .sort()

const nextRuntimePresent = pageFiles.length > 0
const missingRoutes = nextRuntimePresent
  ? expectedRoutes.filter((route) => !actualRoutes.includes(route))
  : []
const unexpectedRoutes = nextRuntimePresent
  ? actualRoutes.filter((route) => !expectedRoutes.includes(route))
  : []
const duplicateRoutes = nextRuntimePresent
  ? actualRoutes.filter((route, index) => actualRoutes.indexOf(route) !== index)
  : []
const startMissingRoutes = expectedRoutes.filter((route) => !startRoutes.includes(route))
const startUnexpectedRoutes = startRoutes.filter((route) => !expectedRoutes.includes(route))
const startDuplicateRoutes = startRoutes.filter(
  (route, index) => startRoutes.indexOf(route) !== index
)

if (
  manifest.length !== 36 ||
  missingRoutes.length ||
  unexpectedRoutes.length ||
  duplicateRoutes.length ||
  startMissingRoutes.length ||
  startUnexpectedRoutes.length ||
  startDuplicateRoutes.length
) {
  console.error("Route manifest mismatch")
  console.error(JSON.stringify({
    expectedCount: manifest.length,
    actualCount: actualRoutes.length,
    missingRoutes,
    unexpectedRoutes,
    duplicateRoutes: [...new Set(duplicateRoutes)],
    startActualCount: startRoutes.length,
    startMissingRoutes,
    startUnexpectedRoutes,
    startDuplicateRoutes: [...new Set(startDuplicateRoutes)],
  }, null, 2))
  process.exit(1)
}

console.log(
  `Route manifest matches ${nextRuntimePresent ? actualRoutes.length : "no"} Next routes and ${startRoutes.length} Start routes.`
)
