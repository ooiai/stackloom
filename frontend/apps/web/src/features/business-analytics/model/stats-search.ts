import type { SearchCodec } from "@/shared/routing/search-codec"

export const statsSearch: SearchCodec<number> = {
  keys: ["days"],
  read: (params) => {
    const days = Number(params.get("days"))
    return Number.isFinite(days) && days > 0 ? days : 30
  },
  write: (days, params) => {
    if (days !== 30) params.set("days", String(days))
  },
}
