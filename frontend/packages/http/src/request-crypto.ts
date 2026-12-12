import CryptoJS from "crypto-js"
import { deflate, inflate } from "pako"

function binaryData(value: ArrayBuffer | Uint8Array): Uint8Array {
  return value instanceof Uint8Array ? value : new Uint8Array(value)
}

function keyAndIv(token: string) {
  const hash = CryptoJS.SHA256(token).toString(CryptoJS.enc.Hex)
  return {
    key: CryptoJS.enc.Hex.parse(hash.slice(0, 32)),
    iv: CryptoJS.enc.Hex.parse(hash.slice(32, 64)),
  }
}

export function isEncryptedRequestData(
  value: unknown
): value is ArrayBuffer | Uint8Array {
  return value instanceof ArrayBuffer || value instanceof Uint8Array
}

export function encryptRequestData(
  data: unknown,
  token: string
): Uint8Array {
  const { key, iv } = keyAndIv(token)
  const encrypted = CryptoJS.AES.encrypt(JSON.stringify(data ?? {}), key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  })
  return deflate(
    `${key.toString(CryptoJS.enc.Hex)}:${iv.toString(CryptoJS.enc.Hex)}:${encrypted.ciphertext.toString(CryptoJS.enc.Hex)}`
  )
}

export function decryptResponseData(data: ArrayBuffer | Uint8Array): unknown {
  const [keyHex, ivHex, encryptedHex] = inflate(binaryData(data), {
    toText: true,
  }).split(":")
  if (!keyHex || !ivHex || !encryptedHex) {
    throw new Error("Invalid encrypted HTTP response")
  }

  const decrypted = CryptoJS.AES.decrypt(
    CryptoJS.lib.CipherParams.create({
      ciphertext: CryptoJS.enc.Hex.parse(encryptedHex),
    }),
    CryptoJS.enc.Hex.parse(keyHex),
    {
      iv: CryptoJS.enc.Hex.parse(ivHex),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    }
  ).toString(CryptoJS.enc.Utf8)
  if (!decrypted) throw new Error("Empty encrypted HTTP response")

  try {
    return JSON.parse(decrypted) as unknown
  } catch {
    return decrypted
  }
}

export function encryptAesToHex(data: unknown, keyValue: unknown): string {
  const encrypted = CryptoJS.AES.encrypt(
    JSON.stringify(data),
    CryptoJS.enc.Hex.parse(keyValue as string),
    {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    }
  )
  return encrypted.ciphertext.toString(CryptoJS.enc.Hex)
}
