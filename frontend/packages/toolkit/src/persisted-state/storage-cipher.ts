import CryptoJS from "crypto-js"

export function createAesCipher(privateKey: string) {
  const encode = (content: string) => aesEncode(privateKey, content)
  const decode = (content: string) => aesDecode(privateKey, content)
  return { encode, decode }
}

export function aesEncode(privateKey: string, content: string) {
  const key = CryptoJS.enc.Utf8.parse(privateKey)
  const message = CryptoJS.enc.Utf8.parse(content)
  return CryptoJS.AES.encrypt(message, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  }).toString()
}

export function aesDecode(privateKey: string, content: string) {
  const key = CryptoJS.enc.Utf8.parse(privateKey)
  const decrypted = CryptoJS.AES.decrypt(content, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  })
  return CryptoJS.enc.Utf8.stringify(decrypted).toString()
}

export function md5Encode(content: string) {
  return CryptoJS.MD5(CryptoJS.enc.Latin1.parse(content)).toString()
}
