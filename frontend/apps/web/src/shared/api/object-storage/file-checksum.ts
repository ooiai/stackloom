import CryptoJS from "crypto-js"

export function fileChecksum(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsArrayBuffer(file)

    reader.onloadend = (event) => {
      if (!event.target?.result) {
        reject(new Error("Failed to read file"))
        return
      }

      const wordArray = CryptoJS.lib.WordArray.create(
        event.target.result as ArrayBuffer
      )
      resolve(CryptoJS.MD5(wordArray).toString())
    }

    reader.onerror = () => reject(new Error("Error reading file"))
  })
}
