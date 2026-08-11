import { globalIgnores } from "eslint/config"
import globals from "globals"

import reactLibrary from "./react-library.mjs"

export default [
  ...reactLibrary,
  globalIgnores(["dist/**", ".output/**", "routeTree.gen.ts"]),
  {
    files: ["scripts/**/*.mjs", "vite.config.ts", "playwright.config.ts"],
    languageOptions: { globals: globals.node },
  },
]
