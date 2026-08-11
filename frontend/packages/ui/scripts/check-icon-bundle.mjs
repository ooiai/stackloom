import { build } from "esbuild"
import { fileURLToPath } from "node:url"

const packageRoot = fileURLToPath(new URL("..", import.meta.url))
const ceilingBytes = 120_000
const maxLucideIconModules = 48

const result = await build({
  absWorkingDir: packageRoot,
  entryPoints: ["scripts/icon-bundle-entry.tsx"],
  bundle: true,
  external: ["react", "react/jsx-runtime"],
  format: "esm",
  metafile: true,
  minify: true,
  platform: "browser",
  treeShaking: true,
  write: false,
})

const bundleBytes = result.outputFiles.reduce(
  (total, output) => total + output.contents.byteLength,
  0
)
const inputModules = Object.keys(result.metafile.inputs)
const lucideIconModules = inputModules.filter((file) =>
  file.includes("lucide-react/dist/esm/icons/")
)
const includesRemix = inputModules.some((file) => file.includes("@remixicon"))

if (bundleBytes > ceilingBytes) {
  throw new Error(
    `Icon bundle is ${bundleBytes} bytes; ceiling is ${ceilingBytes} bytes.`
  )
}
if (lucideIconModules.length > maxLucideIconModules) {
  throw new Error(
    `Icon bundle contains ${lucideIconModules.length} Lucide icon modules; ceiling is ${maxLucideIconModules}.`
  )
}
if (includesRemix) {
  throw new Error("Icon bundle unexpectedly contains @remixicon modules.")
}

console.log(
  `Icon bundle gate passed: ${bundleBytes} bytes, ${lucideIconModules.length} Lucide icon modules, no Remix modules.`
)
