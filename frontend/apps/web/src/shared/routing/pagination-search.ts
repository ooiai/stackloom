import type { PaginationState } from "@tanstack/react-table"
import { createSearchValidator, type SearchCodec } from "./search-codec"

// Existing admin list URL/API contract, shared by users, clients, applications and logs.
export const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100

export function parsePageNumber(value: string | null, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback
}

export function parsePageSize(value: string | null, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= MAX_PAGE_SIZE
    ? Math.floor(parsed)
    : fallback
}

export const paginationSearch: SearchCodec<PaginationState> = {
  keys: ["page", "size"],
  read: (params) => ({
    pageIndex: parsePageNumber(params.get("page"), 1) - 1,
    pageSize: parsePageSize(params.get("size"), DEFAULT_PAGE_SIZE),
  }),
  write: (pagination, params) => {
    if (pagination.pageIndex > 0)
      params.set("page", String(pagination.pageIndex + 1))
    if (pagination.pageSize !== DEFAULT_PAGE_SIZE)
      params.set("size", String(pagination.pageSize))
  },
}

export const validatePaginationSearch = createSearchValidator(paginationSearch)
