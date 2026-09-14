/** Preserve existing string-valued URLs, opaque IDs and repeated parameters. */
export function parseSearch(search: string): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = Object.create(null)
  for (const [key, value] of new URLSearchParams(search)) {
    const previous = result[key]
    result[key] =
      previous === undefined
        ? value
        : [...(Array.isArray(previous) ? previous : [previous]), value]
  }
  return result
}

export function stringifySearch(search: Record<string, unknown>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined || value === null) continue
    for (const item of Array.isArray(value) ? value : [value])
      params.append(key, String(item))
  }
  const result = params.toString()
  return result ? `?${result}` : ""
}

/** Route-level wire contract; feature codecs validate business values lazily. */
export function validateStringSearch(search: Record<string, unknown>) {
  return parseSearch(stringifySearch(search))
}

export function navigationOptions(href: string) {
  const [pathAndSearch, ...hash] = href.split("#")
  const index = pathAndSearch.indexOf("?")
  return {
    to: index < 0 ? pathAndSearch : pathAndSearch.slice(0, index),
    search: parseSearch(index < 0 ? "" : pathAndSearch.slice(index + 1)),
    hash: hash.join("#"),
  }
}
