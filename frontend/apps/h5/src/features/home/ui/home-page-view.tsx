import { Link } from "@tanstack/react-router"
import { useI18n } from "@ooiai/stackloom-i18n"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"

export function HomePageView() {
  const { t } = useI18n()

  return (
    <section className="space-y-6" aria-labelledby="home-title">
      <div className="rounded-3xl bg-primary px-5 py-7 text-primary-foreground shadow-sm">
        <p className="text-sm font-medium opacity-80">{t("common.home.eyebrow")}</p>
        <h1 id="home-title" className="mt-2 text-2xl font-semibold">
          {t("common.home.title")}
        </h1>
        <p className="mt-3 text-sm leading-6 opacity-85">
          {t("common.home.description")}
        </p>
      </div>
      <div className="grid gap-3">
        <Button
          className="h-auto justify-start rounded-2xl px-4 py-4 text-left"
          variant="outline"
          nativeButton={false}
          render={<Link to="/notifications" />}
        >
          <span>
            <span className="block font-semibold">{t("common.home.notificationsTitle")}</span>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {t("common.home.notificationsDescription")}
            </span>
          </span>
        </Button>
        <Button
          className="h-auto justify-start rounded-2xl px-4 py-4 text-left"
          variant="outline"
          nativeButton={false}
          render={<Link to="/account" />}
        >
          <span>
            <span className="block font-semibold">{t("common.home.accountTitle")}</span>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {t("common.home.accountDescription")}
            </span>
          </span>
        </Button>
      </div>
    </section>
  )
}
