import { useCallback, useMemo } from "react"
import { useLocation, useNavigate } from "@tanstack/react-router"

interface NavigationOptions {
  scroll?: boolean
}

export function useRouter() {
  const navigate = useNavigate()
  const push = useCallback(
    (href: string, options?: NavigationOptions) => {
      void options
      return navigate({ to: href })
    },
    [navigate]
  )
  const replace = useCallback(
    (href: string, options?: NavigationOptions) => {
      void options
      return navigate({ to: href, replace: true })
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
  return new URLSearchParams(useLocation().searchStr)
}

export function redirect(href: string): never {
  window.location.replace(href)
  throw new Error(`Redirecting to ${href}`)
}
