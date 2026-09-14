import { parseSearch, stringifySearch } from "./search"

export interface SearchCodec<T> {
  keys: readonly string[]
  read: (params: URLSearchParams) => T
  write: (value: T, params: URLSearchParams) => void
}

export function createSearchValidator<T>(codec: SearchCodec<T>) {
  return (search: Record<string, unknown>) => {
    const params = new URLSearchParams(stringifySearch(search))
    const value = codec.read(params)
    for (const key of codec.keys) params.delete(key)
    codec.write(value, params)
    return parseSearch(params.toString())
  }
}
