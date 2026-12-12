import type { AppLocale } from "@ooiai/stackloom-i18n"
import { useI18n } from "@ooiai/stackloom-i18n"
import { getNameAbbreviation } from "@ooiai/stackloom-toolkit/text"
import { Avatar, AvatarFallback, AvatarImage } from "@ooiai/stackloom-ui/components/ui/avatar"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { Switch } from "@ooiai/stackloom-ui/components/ui/switch"
import type { Theme } from "@ooiai/stackloom-ui/providers/theme-provider"

import type { UserProfileData } from "../api/account.contracts"
import { resolveH5ObjectUrl } from "@/shared/api/object-storage"

import { useAccountController } from "../model/use-account-controller"

export function AccountPage() {
  const { view } = useAccountController()
  return <AccountPageView {...view} />
}

interface AccountPageViewProps {
  profile: UserProfileData | null
  isLoading: boolean
  isError: boolean
  isLoggingOut: boolean
  locale: AppLocale
  theme: Theme
  onRetry(): void
  onLocaleChange(locale: AppLocale): void
  onThemeChange(theme: Theme): void
  onLogout(): void
}

function ProfileRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="flex items-start justify-between gap-4 border-b py-3 last:border-b-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value}</dd>
    </div>
  )
}

export function AccountPageView({
  profile,
  isLoading,
  isError,
  isLoggingOut,
  locale,
  theme,
  onRetry,
  onLocaleChange,
  onThemeChange,
  onLogout,
}: AccountPageViewProps) {
  const { t } = useI18n()
  const avatarUrl = resolveH5ObjectUrl(profile?.avatar_url)

  return (
    <section className="space-y-5" aria-labelledby="account-title">
      <h1 id="account-title" className="text-2xl font-semibold">
        {t("account.title")}
      </h1>

      {isLoading ? (
        <div data-testid="account-loading" className="space-y-3 rounded-2xl border p-5">
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : isError || !profile ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 p-5 text-center">
          <p className="text-sm text-destructive">{t("account.error")}</p>
          <Button className="mt-3" type="button" variant="outline" onClick={onRetry}>
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
              <AvatarFallback>
                {getNameAbbreviation(
                  profile.display_name || profile.nickname || profile.username,
                ) || "S"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {profile.display_name || profile.nickname || profile.username}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {profile.tenant_name}
              </p>
            </div>
          </div>
          <dl className="mt-4">
            <ProfileRow label={t("account.profile.username")} value={profile.username} />
            <ProfileRow label={t("account.profile.email")} value={profile.email} />
            <ProfileRow label={t("account.profile.phone")} value={profile.phone} />
            <ProfileRow label={t("account.profile.jobTitle")} value={profile.job_title} />
          </dl>
        </div>
      )}

      <div className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">{t("account.preferences.title")}</h2>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="h5-dark-theme" className="text-sm font-medium">
            {t("account.preferences.darkTheme")}
          </label>
          <Switch
            id="h5-dark-theme"
            aria-label={t("account.preferences.darkTheme")}
            checked={theme === "dark"}
            onCheckedChange={(checked) => onThemeChange(checked ? "dark" : "light")}
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("account.preferences.language")}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["zh-CN", "en-US"] as const).map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={locale === option ? "default" : "outline"}
                aria-pressed={locale === option}
                onClick={() => onLocaleChange(option)}
              >
                {t(`account.locale.${option === "zh-CN" ? "zh" : "en"}`)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <Button
        className="w-full"
        type="button"
        variant="destructive"
        disabled={isLoggingOut}
        onClick={onLogout}
      >
        {isLoggingOut ? t("account.logout.pending") : t("account.logout.action")}
      </Button>
    </section>
  )
}
