"use client"

import { useCallback, useMemo, useState } from "react"

import { type Filter } from "@ooiai/stackloom-ui/components/reui/filters"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import { systemLogApi } from "@/features/log-explorer/api/log.api"
import type { PageSystemLogParam, SystemLogData } from "@/features/log-explorer/api/log.contracts"
import {
  type LogFilterValue,
  createNumberFilterFromSearchParam,
  createStringFilterFromSearchParam,
  getNumberFilterValue,
  getStringFilterValue,
} from "@/features/log-explorer/lib/log.helpers"
import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query"
import { paginationSearch } from "@/shared/routing/pagination-search"
import { useRouteSearchDraft, useRouteSearchState, type SearchCodec } from "@/shared/routing/use-route-search-state"

interface SystemLogDetailState {
  open: boolean
  log: SystemLogData | null
}

export type SystemLogsFilterValue = LogFilterValue

const DEFAULT_DETAIL_STATE: SystemLogDetailState = {
  open: false,
  log: null,
}

function createFiltersFromSearchParams(searchParams: {
  get: (key: string) => string | null
}) {
  return [
    createStringFilterFromSearchParam(searchParams, "trace_id", "is"),
    createStringFilterFromSearchParam(searchParams, "request_id", "is"),
    createStringFilterFromSearchParam(searchParams, "method", "is"),
    createStringFilterFromSearchParam(searchParams, "result", "is"),
    createStringFilterFromSearchParam(searchParams, "path"),
    createNumberFilterFromSearchParam(searchParams, "status_code"),
  ].filter(Boolean) as Filter<SystemLogsFilterValue>[]
}

const filtersSearch: SearchCodec<Filter<SystemLogsFilterValue>[]> = {
  keys: ["trace_id","request_id","method","result","path","status_code"],
  read: createFiltersFromSearchParams,
  write: (filters, params) => {
    const traceId = getStringFilterValue(filters, "trace_id")
    const requestId = getStringFilterValue(filters, "request_id")
    const method = getStringFilterValue(filters, "method")
    const result = getStringFilterValue(filters, "result")
    const path = getStringFilterValue(filters, "path")
    const statusCode = getNumberFilterValue(filters, "status_code")

    if (traceId) params.set("trace_id", traceId)
    if (requestId) params.set("request_id", requestId)
    if (method) params.set("method", method)
    if (result) params.set("result", result)
    if (path) params.set("path", path)
    if (typeof statusCode === "number") {
      params.set("status_code", String(statusCode))
    }
  },
}

export function useSystemLogsController() {

  const [filters, setFilters] = useRouteSearchDraft(filtersSearch)
  const [pagination, setPagination] = useRouteSearchState(paginationSearch)
  const [detail, setDetail] = useState<SystemLogDetailState>(DEFAULT_DETAIL_STATE)

  const debouncedFilters = useDebouncedValue(filters, 300)

  const pageParams = useMemo<PageSystemLogParam>(
    () => ({
      trace_id: getStringFilterValue(debouncedFilters, "trace_id"),
      request_id: getStringFilterValue(debouncedFilters, "request_id"),
      method: getStringFilterValue(debouncedFilters, "method"),
      result: getStringFilterValue(debouncedFilters, "result"),
      path: getStringFilterValue(debouncedFilters, "path"),
      status_code: getNumberFilterValue(debouncedFilters, "status_code"),
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [debouncedFilters, pagination.pageIndex, pagination.pageSize]
  )


  const logsQuery = useQuery({
    enabled: filters === debouncedFilters,
    queryKey: ["logs", "system", pageParams],
    queryFn: () => systemLogApi.page(pageParams),
    placeholderData: keepPreviousData,
  })

  const handleFiltersChange = useCallback(
    (nextFilters: Filter<SystemLogsFilterValue>[]) => {
      setFilters(nextFilters)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    [setFilters, setPagination]
  )

  const clearFilters = useCallback(() => {
    setFilters([])
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [setFilters, setPagination])

  const openDetail = useCallback((log: SystemLogData) => {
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
