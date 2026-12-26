import type { RequestClientProfile } from "@ooiai/stackloom-http"

export interface AuthClientProfile extends RequestClientProfile {
  basicTag: string
  basicAuth: string
  basicRefreshToken: string
  storageNamespace: string
}

export function createAuthClientProfile(
  prefix: string | undefined,
  platform: "web" | "h5"
): AuthClientProfile {
  const namespace = prefix?.trim().toLowerCase() || "stackloom"
  const basic = `${namespace}_${platform}`
  const clientId = basic.toUpperCase()

  return {
    scope: clientId,
    clientId,
    basicTag: `${basic}::basic`,
    basicAuth: `${basic}::auth`,
    basicRefreshToken: `${basic}::refresh_token`,
    storageNamespace: `${namespace}:${platform}`,
  }
}

export const STACKLOOM_WEB_AUTH_PROFILE = createAuthClientProfile("STACKLOOM", "web")
export const STACKLOOM_H5_AUTH_PROFILE = createAuthClientProfile("STACKLOOM", "h5")
