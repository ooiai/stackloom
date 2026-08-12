import { useI18n } from "@ooiai/stackloom-i18n"

export function MobileHeader() {
  const { t } = useI18n()

  return (
    <header
      data-testid="mobile-header"
      className="sticky top-0 z-20 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur"
    >
      <div className="mx-auto flex h-14 w-full max-w-lg items-center px-4">
        <span className="flex size-8 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground" aria-hidden="true">
          S
        </span>
        <p className="ml-3 font-semibold">{t("common.appName")}</p>
      </div>
    </header>
  )
}
