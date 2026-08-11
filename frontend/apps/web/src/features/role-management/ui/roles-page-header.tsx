"use client"

import { Switch } from "@ooiai/stackloom-ui/components/ui/switch"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"
import { PlusIcon, RefreshCwIcon } from "lucide-react"

interface RolesPageHeaderProps {
  canCreateRoot: boolean
  isFetching: boolean
  showNonBuiltin: boolean
  onRefresh: () => void
  onOpenCreateRoot: () => void
  onToggleShowNonBuiltin: () => void
}

export function RolesPageHeader({
  canCreateRoot,
  isFetching,
  showNonBuiltin,
  onRefresh,
  onOpenCreateRoot,
  onToggleShowNonBuiltin,
}: RolesPageHeaderProps) {
  const { t } = useI18n()

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          {t("roles.page.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("roles.page.subtitle")}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <Switch checked={showNonBuiltin} onCheckedChange={onToggleShowNonBuiltin} />
          {t("roles.page.showNonBuiltin")}
        </label>
        <Button
          hidden
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isFetching}
        >
          <RefreshCwIcon className={isFetching ? "animate-spin" : undefined} />
          {t("common.actions.refresh")}
        </Button>
        {canCreateRoot ? (
          <Button onClick={onOpenCreateRoot}>
            <PlusIcon />
            {t("roles.page.addRoot")}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
