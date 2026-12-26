import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"

export interface StackLoomH5PublicEnv {
  readonly VITE_AUTH_PREFIX?: string
  readonly VITE_STACKLOOM_BASE_URL?: string
  readonly VITE_STACKLOOM_OSS_URL?: string
  readonly VITE_STACKLOOM_SIGNATURE_KEY?: string
}

export function resolvePublicRuntimeConfig(env: StackLoomH5PublicEnv) {
  return {
    authProfile: createAuthClientProfile(env.VITE_AUTH_PREFIX, "h5"),
    baseUrl: env.VITE_STACKLOOM_BASE_URL || "",
    ossUrl: env.VITE_STACKLOOM_OSS_URL || "",
    signatureKey: env.VITE_STACKLOOM_SIGNATURE_KEY || "",
  }
}
