import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"
import { loadEnv } from "vite"

const { VITE_AUTH_PREFIX } = loadEnv("development", process.cwd(), "VITE_AUTH_PREFIX")

export const h5Profile = createAuthClientProfile(VITE_AUTH_PREFIX, "h5")
export const webProfile = createAuthClientProfile(VITE_AUTH_PREFIX, "web")
