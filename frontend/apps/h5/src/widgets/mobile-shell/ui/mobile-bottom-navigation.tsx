import { Link, useLocation } from "@tanstack/react-router"
import { useI18n } from "@ooiai/stackloom-i18n"
import { Icon } from "@ooiai/stackloom-ui/components/topui/icon"
import { cn } from "@ooiai/stackloom-ui/lib/cn"

const NAV_ITEMS = [
  { icon: "House", key: "home", path: "/" },
  { icon: "Bell", key: "notifications", path: "/notifications" },
  { icon: "UserKey", key: "account", path: "/account" },
] as const

export function MobileBottomNavigation() {
  const { t } = useI18n()
  const location = useLocation()

  return (
    <nav
      data-testid="mobile-bottom-navigation"
      aria-label={t("navigation.ariaLabel")}
      className="sticky bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto grid h-16 w-full max-w-lg grid-cols-3">
        {NAV_ITEMS.map((item) => {
          const active = location.pathname === item.path
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors",
                active && "text-primary",
              )}
            >
              <Icon name={item.icon} className="size-5" aria-hidden="true" />
              <span>{t(`navigation.${item.key}`)}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
