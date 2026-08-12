"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react"

export type Theme = "light" | "dark"

interface ThemeContextValue {
  theme: Theme
  setTheme(theme: Theme): void
  toggleTheme(): void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const themeListeners = new Set<() => void>()

function readStoredTheme(storageKey: string, defaultTheme: Theme): Theme {
  if (typeof window === "undefined") return defaultTheme
  const storedTheme = window.localStorage.getItem(storageKey)
  return storedTheme === "light" || storedTheme === "dark"
    ? storedTheme
    : defaultTheme
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(theme)
  root.style.colorScheme = theme
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "theme",
}: {
  children: ReactNode
  defaultTheme?: Theme
  storageKey?: string
}) {
  const subscribe = useCallback((listener: () => void) => {
    themeListeners.add(listener)
    window.addEventListener("storage", listener)
    return () => {
      themeListeners.delete(listener)
      window.removeEventListener("storage", listener)
    }
  }, [])
  const getSnapshot = useCallback(
    () => readStoredTheme(storageKey, defaultTheme),
    [defaultTheme, storageKey],
  )
  const getServerSnapshot = useCallback(() => defaultTheme, [defaultTheme])
  const theme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      window.localStorage.setItem(storageKey, nextTheme)
      applyTheme(nextTheme)
      themeListeners.forEach((listener) => listener())
    },
    [storageKey],
  )
  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [setTheme, theme])
  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [setTheme, theme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used within a ThemeProvider")
  return context
}
