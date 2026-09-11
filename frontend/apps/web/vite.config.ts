import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"

const appRoot = fileURLToPath(new URL(".", import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, appRoot, "")

  return {
    envDir: appRoot,
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      port: Number(env.STACKLOOM_DEV_PORT),
      host: env.STACKLOOM_DEV_HOST,
      allowedHosts: (env.STACKLOOM_DEV_ALLOWED_HOST ?? "")
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean),
      proxy: {
        "/apiv1": {
          target: env.STACKLOOM_START_API_PROXY ?? "http://admindev.ooiai.com",
          changeOrigin: true,
        },
      },
    },
    plugins: [tailwindcss(), tanstackStart(), react()],
  }
})
