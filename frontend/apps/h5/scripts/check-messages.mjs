import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const messagesRoot = path.join(packageRoot, "src/shared/i18n/messages")
const locales = ["zh-CN", "en-US"]
const expectedFiles = [
  "account.json",
  "auth.json",
  "common.json",
  "errors.json",
  "navigation.json",
  "notifications.json",
]

function collectKeyPaths(value, prefix = "") {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return [prefix]
  }
  return Object.entries(value).flatMap(([key, child]) =>
    collectKeyPaths(child, prefix ? `${prefix}.${key}` : key),
  )
}

async function loadLocale(locale) {
  const localeRoot = path.join(messagesRoot, locale)
  const entries = await readdir(localeRoot, { withFileTypes: true })
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort()
  const modules = Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        file,
        JSON.parse(await readFile(path.join(localeRoot, file), "utf8")),
      ]),
    ),
  )
  return { files, modules }
}

const catalogs = Object.fromEntries(
  await Promise.all(locales.map(async (locale) => [locale, await loadLocale(locale)])),
)
const errors = []

for (const locale of locales) {
  if (JSON.stringify(catalogs[locale].files) !== JSON.stringify(expectedFiles)) {
    errors.push(`[${locale}] expected exactly: ${expectedFiles.join(", ")}`)
  }
}

for (const file of expectedFiles) {
  const baseKeys = collectKeyPaths(catalogs[locales[0]].modules[file]).sort()
  const comparisonKeys = collectKeyPaths(catalogs[locales[1]].modules[file]).sort()
  if (JSON.stringify(baseKeys) !== JSON.stringify(comparisonKeys)) {
    errors.push(`[${file}] locale key paths do not match`)
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"))
  process.exit(1)
}

console.log("H5 message catalogs contain six aligned application-local modules.")
