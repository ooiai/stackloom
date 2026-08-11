"use client"

import * as React from "react"

import { NavMain } from "./nav-main"
import { NavUser } from "./nav-user"
import { TeamSwitcher } from "./team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@ooiai/stackloom-ui/components/ui/sidebar"
import { useHeaderContext } from "@/entities/account"
import { useMyTenants } from "../model/use-my-tenants"
import { useWebCurrentMenus } from "../model/use-web-current-menus"
import type { NotificationBellData } from "@/features/notifications"

export function AppSidebar({
  notificationBellData,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  notificationBellData: NotificationBellData
}) {
  const { user } = useHeaderContext()
  const { data: teams = [] } = useMyTenants()
  const { menus } = useWebCurrentMenus()

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={menus} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} notificationBellData={notificationBellData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
