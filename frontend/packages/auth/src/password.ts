import CryptoJS from "crypto-js"

export function hashAuthPassword(password: string): string {
  return CryptoJS.MD5(CryptoJS.MD5(password).toString()).toString()
}
