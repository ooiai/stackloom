"use client"

import { useCallback, useMemo, useState } from "react"

import { type Filter } from "@ooiai/stackloom-ui/components/reui/filters"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import { auditLogApi } from "@/features/log-explorer/api/log.api"
import type { AuditLogData, PageAuditLogParam } from "@/features/log-explorer/api/log.contracts"
import {
  type LogFilterValue,
  createStringFilterFromSearchParam,
  getStringFilterValue,
} from "@/features/log-explorer/lib/log.helpers"
import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query"
import { paginationSearch } from "@/shared/routing/pagination-search"
import { useRouteSearchDraft, useRouteSearchState, type SearchCodec } from "@/shared/routing/use-route-search-state"

interface AuditLogDetailState {
  open: boolean
  log: AuditLogData | null
}

export type AuditLogsFilterValue = LogFilterValue

const DEFAULT_DETAIL_STATE: AuditLogDetailState = {
  open: false,
  log: null,
}

function createFiltersFromSearchParams(searchParams: {
  get: (key: string) => string | null
}) {
  return [
    createStringFilterFromSearchParam(searchParams, "trace_id", "is"),
    createStringFilterFromSearchParam(searchParams, "target_type"),
    createStringFilterFromSearchParam(searchParams, "target_id", "is"),
    createStringFilterFromSearchParam(searchParams, "action"),
    createStringFilterFromSearchParam(searchParams, "result", "is"),
  ].filter(Boolean) as Filter<AuditLogsFilterValue>[]
}

const filtersSearch: SearchCodec<Filter<AuditLogsFilterValue>[]> = {
  keys: ["trace_id","target_type","target_id","action","result"],
  read: createFiltersFromSearchParams,
  write: (filters, params) => {
    const traceId = getStringFilterValue(filters, "trace_id")
    const targetType = getStringFilterValue(filters, "target_type")
    const targetId = getStringFilterValue(filters, "target_id")
    const action = getStringFilterValue(filters, "action")
    const result = getStringFilterValue(filters, "result")

    if (traceId) params.set("trace_id", traceId)
    if (targetType) params.set("target_type", targetType)
    if (targetId) params.set("target_id", targetId)
    if (action) params.set("action", action)
    if (result) params.set("result", result)
  },
}

export function useAuditLogsController() {

  const [filters, setFilters] = useRouteSearchDraft(filtersSearch)
  const [pagination, setPagination] = useRouteSearchState(paginationSearch)
  const [detail, setDetail] = useState<AuditLogDetailState>(DEFAULT_DETAIL_STATE)

  const debouncedFilters = useDebouncedValue(filters, 300)

  const pageParams = useMemo<PageAuditLogParam>(
    () => ({
      trace_id: getStringFilterValue(debouncedFilters, "trace_id"),
      target_type: getStringFilterValue(debouncedFilters, "target_type"),
      target_id: getStringFilterValue(debouncedFilters, "target_id"),
      action: getStringFilterValue(debouncedFilters, "action"),
      result: getStringFilterValue(debouncedFilters, "result"),
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [debouncedFilters, pagination.pageIndex, pagination.pageSize]
  )


  const logsQuery = useQuery({
    enabled: filters === debouncedFilters,
    queryKey: ["logs", "audit", pageParams],
    queryFn: () => auditLogApi.page(pageParams),
    placeholderData: keepPreviousData,
  })

  const handleFiltersChange = useCallback(
    (nextFilters: Filter<AuditLogsFilterValue>[]) => {
      setFilters(nextFilters)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    [setFilters, setPagination]
  )

  const clearFilters = useCallback(() => {
    setFilters([])
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [setFilters, setPagination])

  const openDetail = useCallback((log: AuditLogData) => {
    setDetail({
      open: true,
      log,
    })
  }, [])

  const closeDetail = useCallback(() => {
    setDetail(DEFAULT_DETAIL_STATE)
  }, [])

  return {
    view: {
      filters,
      logs: logsQuery.data?.items ?? [],
      total: logsQuery.data?.total ?? 0,
      isGridLoading: logsQuery.isLoading || logsQuery.isPlaceholderData,
      isFetching: logsQuery.isFetching,
      pagination,
      onPaginationChange: setPagination,
      onFiltersChange: handleFiltersChange,
      onClearFilters: clearFilters,
      onRefresh: () => {
        void logsQuery.refetch()
      },
      onOpenDetail: openDetail,
    },
    detail: {
      ...detail,
      onClose: closeDetail,
    },
  }
}
