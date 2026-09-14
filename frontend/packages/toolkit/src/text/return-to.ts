const RETURN_TO_ORIGIN = "https://stackloom.invalid"
const UNSAFE_RETURN_TO_CHARACTERS = /[\\\u0000-\u001f\u007f]/

function decodeRepeatedly(value: string) {
  let decoded = value
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decodeURIComponent(decoded)
    if (next === decoded) break
    decoded = next
  }
  return decoded
}

export function resolveLocalReturnTo(
  value: unknown,
  fallback = "/",
  excludedPathnames: readonly string[] = [],
) {
  if (typeof value !== "string" || UNSAFE_RETURN_TO_CHARACTERS.test(value)) {
    return fallback
  }

  try {
    const decoded = decodeRepeatedly(value)

    if (
      UNSAFE_RETURN_TO_CHARACTERS.test(decoded) ||
      !decoded.startsWith("/") ||
      decoded.startsWith("//")
    ) {
      return fallback
    }

    const url = new URL(value, RETURN_TO_ORIGIN)
    if (url.origin !== RETURN_TO_ORIGIN) return fallback

    const decodedPathname = decodeRepeatedly(url.pathname)
    if (
      UNSAFE_RETURN_TO_CHARACTERS.test(decodedPathname) ||
      !decodedPathname.startsWith("/") ||
      decodedPathname.startsWith("//")
    ) {
      return fallback
    }

    const decodedPathUrl = new URL(decodedPathname, RETURN_TO_ORIGIN)
    if (decodedPathUrl.origin !== RETURN_TO_ORIGIN) return fallback
    if (excludedPathnames.includes(decodedPathUrl.pathname.replace(/\/$/, "")))
      return fallback

    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
