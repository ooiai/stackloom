import CryptoJS from "crypto-js"

export function signRequest(
  timestamp: number,
  method: string,
  uri: string,
  body: string,
  params: Record<string, unknown>,
  secretKey: string
): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map(
      (key) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(params[key]))}`
    )
    .join("&")
  return CryptoJS.HmacSHA256(
    `${timestamp}${method}${uri}${body}${sortedParams}`,
    secretKey
  ).toString(CryptoJS.enc.Hex)
}
