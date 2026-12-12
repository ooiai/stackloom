import type { RegisteredRouter } from "@tanstack/react-router"
import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"

export enum STORAGE_ENUM {
  // TOKEN = "token",
  // REQUEST_TOKEN = "request_token",
  // FP = "fingerprint2",
  // AUTH = "auth",
  TOKEN = "token",
  REQUEST_TOKEN = "request_token",
  FP = "fingerprint2",
  AUTH = "auth",
  USER_ROLES = "user_roles",
  ADMIN_ROLES = "admin_roles",
}

export const HTTP_REQUEST_ENUM = {
  SCOPE: STACKLOOM_WEB_AUTH_PROFILE.scope,
  CLIENTID: STACKLOOM_WEB_AUTH_PROFILE.clientId,
  BASIC_TAG: STACKLOOM_WEB_AUTH_PROFILE.basicTag,
  BASIC_AUTH: STACKLOOM_WEB_AUTH_PROFILE.basicAuth,
} as const

export enum API_ENUM {
  REFRESH_TOKEN = "/apiv1/auth/signin/refresh_token",
}

export const ROUTER_ENUM = {
  HOME: "/",
  DASHBOARD: "/dashboard",
  MEMBER: "/member",
  NOTIFICATIONS: "/notifications",
  TOOLS_NOTIFICATIONS: "/tools/notifications",
  TOOLS_NOTIFICATION_INBOX: "/tools/notifications/inbox",
  SIGNIN: "/signin",
  SIGNUP: "/signup",
  PRICING: "/pricing",
} as const satisfies Record<string, keyof RegisteredRouter["routesByPath"]>

export enum OSS_ENUM {
  IMAGES = "images",
}
