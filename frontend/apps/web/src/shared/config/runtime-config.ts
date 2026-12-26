import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"

export interface StackLoomPublicEnv {
  readonly VITE_AUTH_PREFIX?: string
  readonly VITE_STACKLOOM_BASE_URL?: string
  readonly VITE_STACKLOOM_OSS_URL?: string
  readonly VITE_STACKLOOM_SIGNATURE_KEY?: string
}

export function resolvePublicRuntimeConfig(env: StackLoomPublicEnv) {
  return {
    authProfile: createAuthClientProfile(env.VITE_AUTH_PREFIX, "web"),
    baseUrl: env.VITE_STACKLOOM_BASE_URL || "",
    ossUrl: env.VITE_STACKLOOM_OSS_URL || "",
    signatureKey: env.VITE_STACKLOOM_SIGNATURE_KEY || "",
  }
}
