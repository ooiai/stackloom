import type { SearchCodec } from "@/shared/routing/search-codec"
import {
  DEFAULT_STORAGE_PAGE_SIZE,
  parseStoragePageSize,
} from "../lib/storage.helpers"

export const providerSearch: SearchCodec<string> = {
  keys: ["provider"],
  read: (params) => params.get("provider") ?? "",
  write: (value, params) => {
    if (value) params.set("provider", value)
  },
}
export const prefixSearch: SearchCodec<string> = {
  keys: ["prefix"],
  read: (params) => params.get("prefix") ?? "",
  write: (value, params) => {
    if (value.trim()) params.set("prefix", value.trim())
  },
}
export const sizeSearch: SearchCodec<number> = {
  keys: ["size"],
  read: (params) =>
    parseStoragePageSize(params.get("size"), DEFAULT_STORAGE_PAGE_SIZE),
  write: (value, params) => {
    if (value !== DEFAULT_STORAGE_PAGE_SIZE) params.set("size", String(value))
  },
}
