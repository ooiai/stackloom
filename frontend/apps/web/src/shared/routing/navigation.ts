import { useCallback, useMemo } from "react"
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router"
import { navigationOptions, stringifySearch } from "./search"

interface NavigationOptions {
  scroll?: boolean
}

export function useRouter() {
  const navigate = useNavigate()
  const push = useCallback(
    (href: string, options?: NavigationOptions) => {
      return navigate({ ...navigationOptions(href), resetScroll: options?.scroll })
    },
    [navigate]
  )
  const replace = useCallback(
    (href: string, options?: NavigationOptions) => {
      return navigate({ ...navigationOptions(href), replace: true, resetScroll: options?.scroll })
    },
    [navigate]
  )
  const back = useCallback(() => window.history.back(), [])
  const refresh = useCallback(() => window.location.reload(), [])

  return useMemo(
    () => ({ push, replace, back, refresh }),
    [back, push, refresh, replace]
  )
}

export function usePathname() {
  return useLocation().pathname
}

export function useSearchParams() {
  const search = useSearch({ strict: false })
  const serialized = stringifySearch(search)
  return useMemo(() => new URLSearchParams(serialized), [serialized])
}

export function redirect(href: string): never {
  window.location.replace(href)
  throw new Error(`Redirecting to ${href}`)
}
