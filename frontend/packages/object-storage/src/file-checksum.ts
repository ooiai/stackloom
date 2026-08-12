import CryptoJS from "crypto-js"

export async function fileChecksum(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  const wordArray = CryptoJS.lib.WordArray.create(buffer as never)
  return CryptoJS.MD5(wordArray).toString()
}
