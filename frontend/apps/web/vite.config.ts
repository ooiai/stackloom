import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"

const workspaceRoot = fileURLToPath(new URL("../..", import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, "")

  return {
    envDir: workspaceRoot,
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      port: 8606,
      host: "0.0.0.0",
      allowedHosts: ["stackloomdev.ooiai.com"],
      proxy: {
        "/apiv1": {
          target: env.STACKLOOM_START_API_PROXY ?? "http://stackloomdev.ooiai.com",
          changeOrigin: true,
        },
      },
    },
    plugins: [tailwindcss(), tanstackStart(), react()],
  }
})
