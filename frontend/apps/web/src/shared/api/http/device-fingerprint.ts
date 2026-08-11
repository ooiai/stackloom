import FingerprintJS from "@fingerprintjs/fingerprintjs"

import { STORAGE_ENUM } from "@/shared/config/enums"
import {
  getStorageItem,
  setStorageItem,
} from "@/shared/lib/persisted-state/persisted-state"

export function getDeviceFingerprint() {
  const storedFingerprint = getStorageItem(STORAGE_ENUM.FP) as string | null

  if (!storedFingerprint) {
    void FingerprintJS.load()
      .then((fingerprint) => fingerprint.get())
      .then((result) => {
        setStorageItem(STORAGE_ENUM.FP, result.visitorId)
      })
      .catch((error: unknown) => {
        console.error("Failed to get fingerprint:", error)
      })
  }

  return storedFingerprint ?? ""
}
