export interface StackLoomPublicEnv {
  readonly VITE_STACKLOOM_BASE_URL?: string
  readonly VITE_STACKLOOM_OSS_URL?: string
  readonly VITE_STACKLOOM_SIGNATURE_KEY?: string
}

export function resolvePublicRuntimeConfig(env: StackLoomPublicEnv) {
  return {
    baseUrl: env.VITE_STACKLOOM_BASE_URL || "",
    ossUrl: env.VITE_STACKLOOM_OSS_URL || "",
    signatureKey: env.VITE_STACKLOOM_SIGNATURE_KEY || "",
  }
}
