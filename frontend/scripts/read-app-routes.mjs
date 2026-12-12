import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { Generator, getConfig, inferFullPath } from "@tanstack/router-generator"

// Generate in isolation: checking must not rewrite route sources or trust a stale tree.
export async function readAppRoutes(appRoot) {
  const root = await mkdtemp(path.join(tmpdir(), "stackloom-routes-"))
  try {
    await cp(path.join(appRoot, "src/routes"), path.join(root, "src/routes"), { recursive: true })
    const config = getConfig({ tmpDir: path.join(root, "tmp"), disableLogging: true }, root)
    const generator = new Generator({ root, config })
    await generator.run()
    const { acc } = await generator.getCrawlingResult()
    return acc.routeNodes.map((node) => ({
      id: node.routePath,
      parent: node.parent?.routePath ?? "__root__",
      url: node.isNonPath ? null : inferFullPath(node).replace(/\/$/, "") || "/",
    }))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
