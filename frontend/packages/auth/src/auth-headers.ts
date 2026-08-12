import type { HttpRequestConfig } from "@ooiai/stackloom-http"

import type { AuthClientProfile } from "./client-profile.ts"

export type AuthBasicCredential = "tag" | "auth" | "refresh"

const doubleBase64 = (value: string) => btoa(btoa(value))

export function createAuthClientHeaders(profile: AuthClientProfile) {
  return {
    "X-Client-ID": profile.clientId,
    Scope: profile.scope,
  }
}

export function createAuthBasicConfig(
  profile: AuthClientProfile,
  credential: AuthBasicCredential,
): HttpRequestConfig {
  const value =
    credential === "tag"
      ? profile.basicTag
      : credential === "refresh"
        ? profile.basicRefreshToken
        : profile.basicAuth

  return {
    headers: {
      Authorization: `Basic ${doubleBase64(value)}`,
      ...createAuthClientHeaders(profile),
    },
  }
}
