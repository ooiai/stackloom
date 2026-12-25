"use client"

import { LogOperator, LogTenant } from "./log-identities"
import { DetailSheet } from "@ooiai/stackloom-ui/components/topui/detail-sheet"
import { formatLogValue } from "@/features/log-explorer/lib/log.helpers"
import { formatDateTimeAt } from "@/shared/lib/date/time"
import { useI18n } from "@/shared/i18n/provider"
import type { OperationLogData } from "@/features/log-explorer/api/log.contracts"

interface OperationLogDetailSheetProps {
  open: boolean
  log: OperationLogData | null
  onOpenChange: (open: boolean) => void
}

export function OperationLogDetailSheet({
  open,
  log,
  onOpenChange,
}: OperationLogDetailSheetProps) {
  const { t } = useI18n()

  if (!log) {
    return null
  }

  return (
    <DetailSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("logs.operation.detail.title")}
      description={t("logs.operation.detail.description")}
      fields={[
        { label: t("logs.common.fields.id"), value: log.id },
        {
          label: t("logs.common.fields.tenantId"),
          value: <LogTenant id={log.tenant_id} />,
        },
        {
          label: t("logs.common.fields.operatorId"),
          value: <LogOperator id={log.operator_id} />,
        },
        { label: t("logs.common.fields.module"), value: log.module },
        { label: t("logs.common.fields.bizType"), value: log.biz_type },
        {
          label: t("logs.common.fields.bizId"),
          value: formatLogValue(log.biz_id),
        },
        { label: t("logs.common.fields.operation"), value: log.operation },
        { label: t("logs.common.fields.summary"), value: log.summary },
        { label: t("logs.common.fields.result"), value: String(log.result) },
        {
          label: t("logs.common.fields.traceId"),
          value: formatLogValue(log.trace_id),
        },
        {
          label: t("logs.common.fields.createdAt"),
          value: formatDateTimeAt(log.created_at),
        },
      ]}
      jsonSections={[
        {
          title: t("logs.common.sections.beforeSnapshot"),
          value: log.before_snapshot,
        },
        {
          title: t("logs.common.sections.afterSnapshot"),
          value: log.after_snapshot,
        },
      ]}
    />
  )
}
