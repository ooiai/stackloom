import type { ReactNode } from "react"

import { MobileBottomNavigation } from "./mobile-bottom-navigation"
import { MobileHeader } from "./mobile-header"

export function MobileShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background shadow-sm">
      <MobileHeader />
      <main data-testid="mobile-content" className="flex-1 px-4 py-5">
        {children}
      </main>
      <MobileBottomNavigation />
    </div>
  )
}
