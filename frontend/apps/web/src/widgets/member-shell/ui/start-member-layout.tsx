import type { ReactNode } from "react"

import { SidebarInset, SidebarProvider } from "@ooiai/stackloom-ui/components/ui/sidebar"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

import { ProtectedPageWrapper } from "@/features/authentication"
import { useNotificationBellData } from "@/features/notifications"
import { ClientMounted } from "@/shared/ui/client-mounted"

import { AppHeader } from "./app-header"
import { AppSidebar } from "./app-sidebar"

export function StartMemberLayout({ children }: { children: ReactNode }) {
  const notificationBellData = useNotificationBellData()

  return (
    <ProtectedPageWrapper
      loadingComponent={<SpinnerOverlay visible delay={300} />}
    >
      <ClientMounted>
        <SidebarProvider>
          <AppSidebar notificationBellData={notificationBellData} />
          <SidebarInset className="min-h-svh">
            <AppHeader notificationBellData={notificationBellData} />
            <div className="flex flex-1 flex-col">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </ClientMounted>
    </ProtectedPageWrapper>
  )
}
