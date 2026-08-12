import type { RequestClientProfile } from "@ooiai/stackloom-http"

export interface AuthClientProfile extends RequestClientProfile {
  basicTag: string
  basicAuth: string
  basicRefreshToken: string
  storageNamespace: string
}

export const STACKLOOM_WEB_AUTH_PROFILE = {
  scope: "STACKLOOM_WEB",
  clientId: "STACKLOOM_WEB",
  basicTag: "stackloom_web::basic",
  basicAuth: "stackloom_web::auth",
  basicRefreshToken: "stackloom_web::refresh_token",
  storageNamespace: "stackloom:web",
} as const satisfies AuthClientProfile

export const STACKLOOM_H5_AUTH_PROFILE = {
  scope: "STACKLOOM_H5",
  clientId: "STACKLOOM_H5",
  basicTag: "stackloom_h5::basic",
  basicAuth: "stackloom_h5::auth",
  basicRefreshToken: "stackloom_h5::refresh_token",
  storageNamespace: "stackloom:h5",
} as const satisfies AuthClientProfile
