import { useCallback, useMemo, useState, type SetStateAction } from "react"
import { useRouter } from "@tanstack/react-router"
import { useSearchParams } from "./navigation"
import { parseSearch, stringifySearch } from "./search"
import type { SearchCodec } from "./search-codec"
export type { SearchCodec } from "./search-codec"

function selectedSearch(params: URLSearchParams, keys: readonly string[]) {
  const selected = new URLSearchParams()
  for (const key of keys) {
    for (const value of params.getAll(key)) selected.append(key, value)
  }
  return selected.toString()
}

function applyValue<T>(
  codec: SearchCodec<T>,
  value: T,
  params: URLSearchParams,
) {
  for (const key of codec.keys) params.delete(key)
  codec.write(value, params)
  return params
}

/** Router owns committed state; unrelated search fields survive each update. */
export function useRouteSearchState<T>(codec: SearchCodec<T>) {
  const router = useRouter()
  const source = selectedSearch(useSearchParams(), codec.keys)
  const value = useMemo(
    () => codec.read(new URLSearchParams(source)),
    [codec, source],
  )
  const setValue = useCallback(
    (update: SetStateAction<T>) => {
      const params = new URLSearchParams(
        stringifySearch(router.latestLocation.search),
      )
      const current = codec.read(params)
      const next =
        typeof update === "function"
          ? (update as (value: T) => T)(current)
          : update
      const before = params.toString()
      applyValue(codec, next, params)
      if (params.toString() === before) return
      void router.navigate({
        to: router.latestLocation.pathname,
        search: parseSearch(params.toString()),
        replace: true,
        resetScroll: false,
      })
    },
    [codec, router],
  )
  return [value, setValue] as const
}

/** Keep incomplete filter/input drafts; external navigation always restores URL state. */
export function useRouteSearchDraft<T>(codec: SearchCodec<T>) {
  const [value, commit] = useRouteSearchState(codec)
  const source = selectedSearch(useSearchParams(), codec.keys)
  const [draft, setDraft] = useState({ source, expected: source, value })
  let current = draft
  if (draft.source !== source) {
    current = {
      source,
      expected: source,
      value: source === draft.expected ? draft.value : value,
    }
    setDraft(current)
  }
  const update = useCallback(
    (next: SetStateAction<T>) => {
      const nextValue =
        typeof next === "function"
          ? (next as (value: T) => T)(current.value)
          : next
      const expected = selectedSearch(
        applyValue(codec, nextValue, new URLSearchParams()),
        codec.keys,
      )
      setDraft({ source, expected, value: nextValue })
      commit(nextValue)
    },
    [codec, commit, current.value, source],
  )
  return [current.value, update] as const
}
