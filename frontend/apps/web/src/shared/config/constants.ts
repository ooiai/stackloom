import { resolvePublicRuntimeConfig } from "./runtime-config"

export const LOCALE_COOKIE_NAME = "locale"

export const NODE_ENV = import.meta.env.MODE

export const IS_DEV = NODE_ENV === "development"

export const IS_PROD = NODE_ENV === "production"

const publicRuntimeConfig = resolvePublicRuntimeConfig(import.meta.env)

export const WEB_AUTH_PROFILE = publicRuntimeConfig.authProfile
export const PUBLIC_BASE_URL = publicRuntimeConfig.baseUrl
export const PUBLIC_OSS_URL = publicRuntimeConfig.ossUrl
export const PUBLIC_SIGNATURE_KEY = publicRuntimeConfig.signatureKey
