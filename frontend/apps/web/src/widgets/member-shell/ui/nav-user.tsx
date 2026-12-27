"use client"

import { redirectToSigninWithCurrentPath } from "@/shared/routing/return-to"
import { useState } from "react"

import {
  Bell,
  ChevronsUpDown,
  KeyRound,
  LogOut,
  Settings2,
  Sparkles,
  Users,
} from "lucide-react"
import { useNavigate } from "@tanstack/react-router"

import type { NotificationBellData } from "@/features/notifications"
import { AccountSettingsDialog } from "@/features/account-management"
import { ChangePasswordDialog } from "@/features/account-management"
import { Avatar, AvatarFallback, AvatarImage } from "@ooiai/stackloom-ui/components/ui/avatar"
import { resolveAwsObjectUrl } from "@/shared/api/object-storage/object-ref"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ooiai/stackloom-ui/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@ooiai/stackloom-ui/components/ui/sidebar"
import { ROUTER_ENUM } from "@/shared/config/enums"
import { webSession } from "@/shared/api/http/session"
import { useAlertDialog } from "@/shared/ui/alert-dialog-provider"
import { signinApi } from "@/features/authentication"
import type { HeaderContextUserData } from "@/entities/account"
import { getNameAbbreviation } from "@/shared/lib/text/name-abbreviation"
import { useI18n } from "@/shared/i18n/provider"

export function NavUser({
  user,
  notificationBellData,
}: {
  user: HeaderContextUserData | null
  notificationBellData: NotificationBellData
}) {
  const { isMobile } = useSidebar()
  const navigate = useNavigate()
  const { t } = useI18n()
  const dialog = useAlertDialog()
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)

  const displayName = user?.nickname ?? user?.username ?? t("navigation.dashboard.navUser.account")
  const username = user?.username ?? t("navigation.dashboard.navUser.planFallback")
  const avatarSrc = resolveAwsObjectUrl(user?.avatar_url)

  async function executeLogout() {
    const version = webSession.getVersion()
    try {
      await signinApi.logout()
    } finally {
      if (webSession.getVersion() === version) {
        webSession.clear()
        redirectToSigninWithCurrentPath()
      }
    }
  }

  function handleLogout() {
    dialog.show({
      title: t("navigation.dashboard.navUser.logoutConfirmTitle"),
      description: t("navigation.dashboard.navUser.logoutConfirmDescription"),
      cancelText: t("navigation.dashboard.navUser.logoutConfirmCancel"),
      confirmText: t("navigation.dashboard.navUser.logoutConfirmAction"),
      autoCloseOnConfirm: true,
      onConfirm: executeLogout,
    })
  }

  function handleOpenSettings() {
    setMenuOpen(false)

    if (typeof window === "undefined") {
      setSettingsOpen(true)
      return
    }

    window.setTimeout(() => {
      setSettingsOpen(true)
    }, 0)
  }

  function handleOpenPricing() {
    setMenuOpen(false)
    navigate({ to: ROUTER_ENUM.PRICING, search: {} })
  }

  function handleOpenMembers() {
    setMenuOpen(false)
    navigate({ to: ROUTER_ENUM.MEMBER, search: {} })
  }

  function handleOpenChangePassword() {
    setMenuOpen(false)

    if (typeof window === "undefined") {
      setChangePasswordOpen(true)
      return
    }

    window.setTimeout(() => {
      setChangePasswordOpen(true)
    }, 0)
  }

  function handleOpenNotifications() {
    setMenuOpen(false)
    navigate({ to: ROUTER_ENUM.NOTIFICATIONS, search: {} })
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="rounded-lg bg-background transition-[background-color,color] duration-200 hover:bg-primary/[0.05] hover:text-primary data-[state=open]:bg-primary/[0.08] data-[state=open]:text-primary"
                >
                  <Avatar size="default">
                    {user?.avatar_url && (
                      <AvatarImage
                        className="bg-primary/5"
                        src={avatarSrc}
                        alt={displayName}
                      />
                    )}
                    <AvatarFallback>
                      {getNameAbbreviation(displayName || "SL")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                    <p className="truncate text-xs font-medium text-foreground">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {username}
                    </p>
                  </div>

                  <ChevronsUpDown className="ml-auto size-4 shrink-0" />
                </SidebarMenuButton>
              }
            />
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-xl p-1.5"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <div className="rounded-lg bg-muted/40 px-3 py-3 ring-1 ring-border/50">
                <div className="flex items-center gap-3">
                  <Avatar size="default">
                    {user?.avatar_url && (
                      <AvatarImage
                        className="bg-primary/5"
                        src={avatarSrc}
                        alt={displayName}
                      />
                    )}
                    <AvatarFallback className="bg-primary/5">
                      {getNameAbbreviation(displayName || "SL")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left leading-tight">
                    <p className="truncate text-sm font-medium text-foreground">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {username}
                    </p>
                  </div>
                </div>
              </div>

              <DropdownMenuSeparator className="my-1" />

              <DropdownMenuItem
                onClick={handleOpenSettings}
                className="gap-1.5 rounded-md px-2 py-2 hover:bg-primary/5 focus:bg-primary/5"
              >
                <Settings2 className="size-4" />
                {t("navigation.dashboard.navUser.account")}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleOpenNotifications}
                className="gap-1.5 rounded-md px-2 py-2 hover:bg-primary/5 focus:bg-primary/5"
              >
                <Bell className="size-4" />
                <span>{t("navigation.dashboard.navUser.notifications")}</span>
                {notificationBellData.unreadCount > 0 ? (
                  <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
                    {notificationBellData.unreadCount > 99
                      ? "99+"
                      : notificationBellData.unreadCount}
                  </span>
                ) : null}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleOpenMembers}
                className="gap-1.5 rounded-md px-2 py-2 hover:bg-primary/5 focus:bg-primary/5"
              >
                <Users className="size-4" />
                {t("navigation.dashboard.navUser.members")}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleOpenChangePassword}
                className="gap-1.5 rounded-md px-2 py-2 hover:bg-primary/5 focus:bg-primary/5"
              >
                <KeyRound className="size-4" />
                {t("navigation.dashboard.navUser.changePassword")}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={handleOpenPricing}
                className="gap-1.5 rounded-md px-2 py-2 hover:bg-primary/5 focus:bg-primary/5"
              >
                <Sparkles className="size-4" />
                {t("navigation.dashboard.navUser.upgrade")}
              </DropdownMenuItem>

              <DropdownMenuSeparator className="my-1" />

              <DropdownMenuItem
                variant="destructive"
                onClick={handleLogout}
                className="rounded-md"
              >
                <LogOut className="size-4" />
                {t("navigation.dashboard.navUser.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <AccountSettingsDialog
        user={user}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
      <ChangePasswordDialog
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </>
  )
}
