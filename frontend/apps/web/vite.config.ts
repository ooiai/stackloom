import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"

const appRoot = fileURLToPath(new URL(".", import.meta.url))

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, appRoot, "")

  const local = command === "serve" && env.STACKLOOM_LOCAL_API === "1"
  const localPort = Number(env.STACKLOOM_LOCAL_PORT ?? 6620)
  if (local && (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535)) {
    throw new Error("Invalid STACKLOOM_LOCAL_PORT")
  }
  if (local && env.VITE_STACKLOOM_BASE_URL) {
    throw new Error("Local mode requires an empty VITE_STACKLOOM_BASE_URL")
  }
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
          target: local ? `http://127.0.0.1:${localPort}` : env.STACKLOOM_START_API_PROXY ?? "http://admindev.ooiai.com",
          changeOrigin: true,
          ...(local
            ? {
                headers: { "x-real-ip": "127.0.0.1" },
                rewrite: (path: string) => path.replace(/^\/apiv1(?=\/)/, ""),
              }
            : {}),
        },
      },
    },
    plugins: [tailwindcss(), tanstackStart(), react()],
  }
})
