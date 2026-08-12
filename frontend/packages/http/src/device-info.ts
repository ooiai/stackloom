import { encryptAesToHex } from "./request-crypto.ts"

export interface DeviceInfo {
  userAgent: string
  platform: string
  deviceMemory: string
  hardwareConcurrency: string | number
  language: string
  screenWidth: number
  screenHeight: number
  availWidth: number
  availHeight: number
  colorDepth: number
  pixelDepth: number
  appName: string
  appVersion: string
  appCodeName: string
  product: string
  productSub: string
}

type DeviceNavigator = Navigator & {
  deviceMemory?: number
  userAgentData?: { platform?: string }
  userLanguage?: string
}

export function getWebDeviceInfo(): DeviceInfo {
  const nav =
    typeof navigator === "undefined"
      ? undefined
      : (navigator as DeviceNavigator)
  const screen = typeof window === "undefined" ? undefined : window.screen
  return {
    userAgent: nav?.userAgent || "Unknown",
    platform: nav?.userAgentData?.platform || nav?.platform || "Unknown",
    deviceMemory:
      typeof nav?.deviceMemory === "number"
        ? `${nav.deviceMemory} GB`
        : "Unknown",
    hardwareConcurrency: nav?.hardwareConcurrency || "Unknown",
    language: nav?.language || nav?.userLanguage || "Unknown",
    screenWidth: screen?.width || 0,
    screenHeight: screen?.height || 0,
    availWidth: screen?.availWidth || 0,
    availHeight: screen?.availHeight || 0,
    colorDepth: screen?.colorDepth || 0,
    pixelDepth: screen?.pixelDepth || 0,
    appName: nav?.appName || "Unknown",
    appVersion: nav?.appVersion || "Unknown",
    appCodeName: nav?.appCodeName || "Unknown",
    product: nav?.product || "Unknown",
    productSub: nav?.productSub || "Unknown",
  }
}

export function getEncodedDeviceInfo(
  encryptionKey: string,
  now = Date.now()
) {
  const deviceInfo = getWebDeviceInfo()
  const encoded = encryptAesToHex(encryptionKey, {
    ...deviceInfo,
    ts: Math.floor(now / 60_000),
  })
  return { deviceInfo, encoded }
}
