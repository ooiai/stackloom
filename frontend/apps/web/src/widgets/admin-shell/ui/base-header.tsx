"use client"

import { useMemo, useState } from "react"

import {
  LayoutWidthToggle,
  type LayoutWidthMode,
} from "@ooiai/stackloom-ui/components/topui/layout-width-toggle"
import { useCurrentMenus } from "../model/use-current-menus"
import { useHeaderContext } from "@/entities/account"
import { Link as RouterLink } from "@tanstack/react-router"
import Link from "@/shared/routing/link"
import { usePathname } from "@/shared/routing/navigation"
import { first } from "lodash-es"
import Image from "@/shared/ui/image"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@ooiai/stackloom-ui/components/reui/popover"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Icon } from "@ooiai/stackloom-ui/components/topui/icon"
import { useI18n } from "@/shared/i18n/provider"
import { cn } from "@ooiai/stackloom-ui/lib/cn"
import type { MenuTreeNodeData } from "@/entities/navigation"
import {
  ChevronDownIcon,
  LayoutGridIcon,
  Settings2Icon,
} from "lucide-react"
import { HeaderUserMenu } from "./header-user-menu"
import { mergeBaseCurrentMenus } from "@/entities/navigation"
import { NotificationBellPopover } from "@/features/notifications"
import { ROUTER_ENUM } from "@/shared/config/enums"

function isItemActive(item: MenuTreeNodeData, pathname: string): boolean {
  if (
    item.path &&
    item.path !== "/" &&
    (pathname === item.path || pathname.startsWith(`${item.path}/`))
  ) {
    return true
  }

  return item.children.some((child) => isItemActive(child, pathname))
}

const navInteraction =
  "hover:bg-interactive/10 hover:text-interactive focus-visible:bg-interactive/10 focus-visible:text-interactive dark:hover:bg-interactive/15 dark:focus-visible:bg-interactive/15"

function ListItem({
  title,
  children,
  href,
  icon,
  onClick,
}: React.ComponentPropsWithoutRef<"li"> & {
  href: string
  icon?: string | null
  onClick?: () => void
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        aria-label={typeof title === "string" ? title : undefined}
        className={cn(
          "group -mx-2 block rounded-md px-2 py-2 text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-interactive focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
          navInteraction
        )}
      >
        <div className="flex items-start gap-3">
          <div
            hidden={!icon}
            className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground ring-1 ring-border/50 transition duration-200 group-hover:scale-105 group-hover:bg-interactive/10 group-hover:text-interactive group-focus-visible:bg-interactive/10 group-focus-visible:text-interactive"
          >
            <Icon
              name={icon || "LayoutGrid"}
              fallback={<LayoutGridIcon className="size-4" />}
              className="size-4"
            />
          </div>

          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{title}</div>
            <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-muted-foreground transition-colors group-hover:text-foreground/70 group-focus-visible:text-foreground/70">
              {children}
            </p>
          </div>
        </div>
      </Link>
    </li>
  )
}

function AdminNavBar({
  data,
  pathname,
  mobile = false,
}: {
  data: MenuTreeNodeData[]
  pathname: string
  mobile?: boolean
}) {
  const [openPopoverId, setOpenPopoverId] = useState<string | null>(null)
  const items = first(data)?.children || []

  if (items.length === 0) {
    return null
  }

  if (mobile) {
    return (
      <nav className="space-y-4">
        {items.map((item: MenuTreeNodeData) => {
          const active = isItemActive(item, pathname)

          return (
            <section key={item.id} className="space-y-2">
              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium",
                  active ? "bg-primary/10 text-primary" : "text-foreground"
                )}
              >
                <Icon
                  name={item.icon || "LayoutGrid"}
                  fallback={<LayoutGridIcon className="size-4" />}
                  className="size-4"
                />
                {item.name}
              </div>

              <ul className="space-y-1.5">
                {item.children.map((child: MenuTreeNodeData) => (
                  <ListItem
                    key={child.id}
                    title={child.name}
                    href={child.path ?? "#"}
                    icon={child.icon}
                  >
                    {child.description || child.name}
                  </ListItem>
                ))}
              </ul>
            </section>
          )
        })}
      </nav>
    )
  }

  return (
    <nav className="hidden md:block">
      <div className="flex items-center gap-1">
        {items.map((item: MenuTreeNodeData) => {
          const active = isItemActive(item, pathname)

          if (item.children.length === 0) {
            return (
              <Link
                key={item.id}
                href={item.path ?? "#"}
                className={cn(
                  "inline-flex h-9 items-center rounded-md px-3 text-sm font-medium transition",
                  navInteraction,
                  active ? "bg-accent text-foreground" : "text-foreground/80"
                )}
              >
                {item.name}
              </Link>
            )
          }

          return (
            <Popover
              key={item.id}
              open={openPopoverId === item.id}
              onOpenChange={(isOpen) =>
                setOpenPopoverId(isOpen ? item.id : null)
              }
            >
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "h-9 rounded-md px-3 text-sm font-medium",
                      navInteraction,
                      active ? "bg-accent text-foreground" : "text-foreground/80"
                    )}
                  />
                }
              >
                {item.name}
                <ChevronDownIcon className="size-3.5" />
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-96 gap-0 p-2 md:w-lg lg:w-152"
              >
                <ul className="grid gap-2 md:grid-cols-2">
                  {item.children.map((child: MenuTreeNodeData) => (
                    <ListItem
                      key={child.id}
                      title={child.name}
                      href={child.path ?? "#"}
                      icon={child.icon}
                      onClick={() => setOpenPopoverId(null)}
                    >
                      {child.description || child.name}
                    </ListItem>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          )
        })}
      </div>
    </nav>
  )
}

export default function BaseHeader({
  layoutMode = "full",
  onLayoutModeChange,
}: {
  layoutMode?: LayoutWidthMode
  onLayoutModeChange?: (mode: LayoutWidthMode) => void
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const { user, menuCodes } = useHeaderContext()
  const { menus: currentMenus } = useCurrentMenus()

  const trees = useMemo(() => {
    return mergeBaseCurrentMenus(currentMenus, menuCodes).map((node) => ({
      ...node,
      name: node.name,
      children: node.children.map((child) => ({
        ...child,
        name: child.name,
      })),
    }))
  }, [currentMenus, menuCodes])

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-6">
      <div
        className={cn(
          "flex h-16 items-center justify-between gap-4",
          layoutMode === "full" ? "w-full" : "mx-auto max-w-7xl"
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex items-center md:hidden">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("navigation.actions.openMenu")}
                    className="group size-8"
                  />
                }
              >
                <svg
                  className="pointer-events-none"
                  fill="none"
                  height={16}
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  width={16}
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    className="origin-center -translate-y-1.75 transition-all duration-300 ease-[cubic-bezier(.5,.85,.25,1.1)] group-aria-expanded:translate-x-0 group-aria-expanded:translate-y-0 group-aria-expanded:rotate-315"
                    d="M4 12L20 12"
                  />
                  <path
                    className="origin-center transition-all duration-300 ease-[cubic-bezier(.5,.85,.25,1.8)] group-aria-expanded:rotate-45"
                    d="M4 12H20"
                  />
                  <path
                    className="origin-center translate-y-1.75 transition-all duration-300 ease-[cubic-bezier(.5,.85,.25,1.1)] group-aria-expanded:translate-y-0 group-aria-expanded:rotate-135"
                    d="M4 12H20"
                  />
                </svg>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-1 md:hidden">
                <AdminNavBar data={trees} pathname={pathname} mobile />
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex min-w-0 items-center gap-6">
            <RouterLink to="/" className="text-primary hover:text-primary/90">
              <div className="flex items-center gap-3">
                <div className="flex shrink-0 items-center justify-center text-primary">
                  <Image
                    src="/images/logo.png"
                    alt="Stackloom"
                    width={48}
                    height={48}
                    className="w-auto"
                  />
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {t("navigation.brand.title")}
                  </p>
                </div>
              </div>
            </RouterLink>

            <AdminNavBar data={trees} pathname={pathname} />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onLayoutModeChange ? (
            <LayoutWidthToggle
              mode={layoutMode}
              label={
                layoutMode === "full"
                  ? t("common.layout.switchToContained")
                  : t("common.layout.switchToFull")
              }
              onModeChange={onLayoutModeChange}
            />
          ) : null}
          <NotificationBellPopover
            viewAllHref={ROUTER_ENUM.TOOLS_NOTIFICATION_INBOX}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("navigation.actions.settings")}
            className="text-muted-foreground hover:text-foreground"
          >
            <Settings2Icon />
          </Button>
          <HeaderUserMenu user={user} />
        </div>
      </div>
    </header>
  )
}
