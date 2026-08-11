import type { ReactNode } from "react"

import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

import { ProtectedPageWrapper } from "@/features/authentication"
import { ClientMounted } from "@/shared/ui/client-mounted"

import { useBaseLayoutMode } from "../model/use-base-layout-mode"
import BaseHeader from "./base-header"

export function StartAdminLayout({ children }: { children: ReactNode }) {
  const { mode, setMode } = useBaseLayoutMode()

  return (
    <ProtectedPageWrapper
      loadingComponent={<SpinnerOverlay visible delay={300} />}
    >
      <ClientMounted>
        <div className="flex min-h-svh flex-col bg-background">
          <BaseHeader layoutMode={mode} onLayoutModeChange={setMode} />
          <main className="mx-auto w-full max-w-420 flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
        </div>
      </ClientMounted>
    </ProtectedPageWrapper>
  )
}
