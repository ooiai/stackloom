"use client"

import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { CheckIcon } from "lucide-react"
import { useI18n } from "@/shared/i18n/provider"
import { useLogRetention } from "../model/use-log-retention"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@ooiai/stackloom-ui/components/ui/sheet"

const RETENTION_OPTIONS = [
  { label: "Keep all", value: null, i18nKey: "logs.keep_all" },
  { label: "1 week", value: 7, i18nKey: "logs.one_week" },
  { label: "1 month", value: 30, i18nKey: "logs.one_month" },
  { label: "3 months", value: 90, i18nKey: "logs.three_months" },
  { label: "6 months", value: 180, i18nKey: "logs.six_months" },
  { label: "1 year", value: 365, i18nKey: "logs.one_year" },
] as const

interface LogRetentionSettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  logType: "system_log" | "audit_log" | "operation_log"
}

export function LogRetentionSettingsSheet({
  open,
  onOpenChange,
  logType,
}: LogRetentionSettingsSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        {open && <RetentionEditor key={logType} logType={logType} onOpenChange={onOpenChange} />}
      </SheetContent>
    </Sheet>
  )
}

function RetentionEditor({ logType, onOpenChange }: Omit<LogRetentionSettingsSheetProps, "open">) {
  const { t } = useI18n()
  const { policy, selectedDays, setSelectedDays, isLoading, error, retry, handleSave } = useLogRetention(logType, () => onOpenChange(false))
  return (
    <>
        <SheetHeader>
          <SheetTitle>{t("logs.retention_settings")}</SheetTitle>
          <SheetDescription>
            {t("logs.retention_period_description")}
          </SheetDescription>
        </SheetHeader>

        <div className="grid flex-1 auto-rows-min gap-6 px-4">
          <div>
            <label className="mb-4 block text-sm font-medium">
              {t("logs.retention_period")}
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy={isLoading && !policy}>
              {RETENTION_OPTIONS.map((option) => isLoading && !policy ? (
                <Skeleton key={option.label} className="h-14 rounded-xl" />
              ) : (
                <Button
                  key={option.label}
                  type="button"
                  onClick={() => setSelectedDays(option.value)}
                  disabled={isLoading}
                  variant="outline"
                  className={`h-auto min-h-14 w-full justify-between rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                    selectedDays === option.value
                      ? "border-primary bg-primary/10 text-primary hover:bg-primary/15"
                      : "border-border bg-background text-foreground hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selectedDays === option.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40 bg-background"
                      }`}
                    >
                      {selectedDays === option.value && (
                        <CheckIcon className="h-3 w-3" />
                      )}
                    </span>
                    <span className="text-sm font-medium leading-none">
                      {t(option.i18nKey)}
                    </span>
                  </span>
                  {selectedDays === option.value && (
                    <span className="text-xs font-medium text-primary/80">
                      {t("logs.selected")}
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </div>

          {policy?.last_cleanup_at && (
            <div className="rounded-lg bg-muted/50 p-3">
              <div className="text-xs text-muted-foreground">
                {t("logs.last_cleanup")}
              </div>
              <div className="mt-1 text-sm font-medium">
                {new Date(policy.last_cleanup_at).toLocaleString()}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-destructive/10 p-3">
              <div className="text-sm text-destructive">{error}</div>
              {!policy && <Button variant="outline" onClick={retry}>{t("common.actions.refresh")}</Button>}
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="flex-1"
          >
            {t("logs.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isLoading || !policy}
            className="flex-1"
          >
            {isLoading && policy ? t("logs.saving") : t("logs.save")}
          </Button>
        </div>
    </>
  )
}
