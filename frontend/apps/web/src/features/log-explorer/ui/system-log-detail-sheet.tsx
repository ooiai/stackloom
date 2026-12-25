"use client"

import { LogOperator, LogTenant } from "./log-identities"
import { DetailSheet } from "@ooiai/stackloom-ui/components/topui/detail-sheet"
import { formatLogValue } from "@/features/log-explorer/lib/log.helpers"
import { formatDateTimeAt } from "@/shared/lib/date/time"
import { useI18n } from "@/shared/i18n/provider"
import type { SystemLogData } from "@/features/log-explorer/api/log.contracts"

interface SystemLogDetailSheetProps {
  open: boolean
  log: SystemLogData | null
  onOpenChange: (open: boolean) => void
}

export function SystemLogDetailSheet({
  open,
  log,
  onOpenChange,
}: SystemLogDetailSheetProps) {
  const { t } = useI18n()

  if (!log) {
    return null
  }

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("logs.system.detail.title")}
      description={t("logs.system.detail.description")}
      fields={[
        { label: t("logs.common.fields.id"), value: log.id },
        {
          label: t("logs.common.fields.traceId"),
          value: formatLogValue(log.trace_id),
        },
        {
          label: t("logs.common.fields.requestId"),
          value: formatLogValue(log.request_id),
        },
        { label: t("logs.common.fields.method"), value: log.method },
        { label: t("logs.common.fields.path"), value: log.path },
        {
          label: t("logs.common.fields.module"),
          value: formatLogValue(log.module),
        },
        {
          label: t("logs.common.fields.action"),
          value: formatLogValue(log.action),
        },
        {
          label: t("logs.common.fields.result"),
          value: formatLogValue(log.result),
        },
        {
          label: t("logs.common.fields.statusCode"),
          value: String(log.status_code),
        },
        {
          label: t("logs.common.fields.latency"),
          value: `${log.latency_ms} ms`,
        },
        {
          label: t("logs.common.fields.tenantId"),
          value: <LogTenant id={log.tenant_id} />,
        },
        {
          label: t("logs.common.fields.operatorId"),
          value: <LogOperator id={log.operator_id} />,
        },
        { label: t("logs.common.fields.ip"), value: formatLogValue(log.ip) },
        {
          label: t("logs.common.fields.userAgent"),
          value: formatLogValue(log.user_agent),
        },
        {
          label: t("logs.common.fields.errorCode"),
          value: formatLogValue(log.error_code),
        },
        {
          label: t("logs.common.fields.errorMessage"),
          value: formatLogValue(log.error_message),
        },
        {
          label: t("logs.common.fields.createdAt"),
          value: formatDateTimeAt(log.created_at),
        },
      ]}
      jsonSections={[
        {
          title: t("logs.common.sections.extra"),
          value: log.ext,
        },
      ]}
    />
  )
}
