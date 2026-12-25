"use client"

import { LogOperator, LogTenant } from "./log-identities"
import { DetailSheet } from "@ooiai/stackloom-ui/components/topui/detail-sheet"
import { formatLogValue } from "@/features/log-explorer/lib/log.helpers"
import { formatDateTimeAt } from "@/shared/lib/date/time"
import { useI18n } from "@/shared/i18n/provider"
import type { AuditLogData } from "@/features/log-explorer/api/log.contracts"

interface AuditLogDetailSheetProps {
  open: boolean
  log: AuditLogData | null
  onOpenChange: (open: boolean) => void
}

export function AuditLogDetailSheet({
  open,
  log,
  onOpenChange,
}: AuditLogDetailSheetProps) {
  const { t } = useI18n()

  if (!log) {
    return null
  }

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("logs.audit.detail.title")}
      description={t("logs.audit.detail.description")}
      fields={[
        { label: t("logs.common.fields.id"), value: log.id },
        {
          label: t("logs.common.fields.traceId"),
          value: formatLogValue(log.trace_id),
        },
        {
          label: t("logs.common.fields.tenantId"),
          value: <LogTenant id={log.tenant_id} />,
        },
        {
          label: t("logs.common.fields.operatorId"),
          value: <LogOperator id={log.operator_id} />,
        },
        {
          label: t("logs.common.fields.targetType"),
          value: log.target_type,
        },
        { label: t("logs.common.fields.targetId"), value: log.target_id },
        { label: t("logs.common.fields.action"), value: log.action },
        { label: t("logs.common.fields.result"), value: log.result },
        {
          label: t("logs.common.fields.reason"),
          value: formatLogValue(log.reason),
        },
        { label: t("logs.common.fields.ip"), value: formatLogValue(log.ip) },
        {
          label: t("logs.common.fields.userAgent"),
          value: formatLogValue(log.user_agent),
        },
        {
          label: t("logs.common.fields.createdAt"),
          value: formatDateTimeAt(log.created_at),
        },
      ]}
      jsonSections={[
        {
          title: t("logs.common.sections.beforeData"),
          value: log.before_data,
        },
        {
          title: t("logs.common.sections.afterData"),
          value: log.after_data,
        },
      ]}
    />
  )
}
