import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"

import { readAppRoutes } from "../../../scripts/read-app-routes.mjs"

const routes = await readAppRoutes(fileURLToPath(new URL("..", import.meta.url)))
const actual = Object.fromEntries(routes.map(({ id, parent, url }) => [id, { parent, url }]))
assert.deepEqual(actual, {
  "/signin": { parent: "__root__", url: "/signin" },
  "/_authenticated": { parent: "__root__", url: null },
  "/_authenticated/": { parent: "/_authenticated", url: "/" },
  "/_authenticated/account": { parent: "/_authenticated", url: "/account" },
  "/_authenticated/notifications": { parent: "/_authenticated", url: "/notifications" },
})
console.log("H5 public routes and protected layout match the release contract.")
