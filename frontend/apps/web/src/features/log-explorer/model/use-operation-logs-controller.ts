"use client"

import { useCallback, useMemo, useState } from "react"

import { type Filter } from "@ooiai/stackloom-ui/components/reui/filters"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import { operationLogApi } from "@/features/log-explorer/api/log.api"
import type {
  OperationLogData,
  PageOperationLogParam,
} from "@/features/log-explorer/api/log.contracts"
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

interface OperationLogDetailState {
  open: boolean
  log: OperationLogData | null
}

export type OperationLogsFilterValue = LogFilterValue

const DEFAULT_DETAIL_STATE: OperationLogDetailState = {
  open: false,
  log: null,
}

function createFiltersFromSearchParams(searchParams: {
  get: (key: string) => string | null
}) {
  return [
    createStringFilterFromSearchParam(searchParams, "keyword"),
    createStringFilterFromSearchParam(searchParams, "module"),
    createStringFilterFromSearchParam(searchParams, "biz_type"),
    createStringFilterFromSearchParam(searchParams, "operation"),
    createNumberFilterFromSearchParam(searchParams, "result"),
    createStringFilterFromSearchParam(searchParams, "trace_id", "is"),
  ].filter(Boolean) as Filter<OperationLogsFilterValue>[]
}

const filtersSearch: SearchCodec<Filter<OperationLogsFilterValue>[]> = {
  keys: ["keyword","module","biz_type","operation","result","trace_id"],
  read: createFiltersFromSearchParams,
  write: (filters, params) => {
    const keyword = getStringFilterValue(filters, "keyword")
    const moduleName = getStringFilterValue(filters, "module")
    const bizType = getStringFilterValue(filters, "biz_type")
    const operation = getStringFilterValue(filters, "operation")
    const result = getNumberFilterValue(filters, "result")
    const traceId = getStringFilterValue(filters, "trace_id")

    if (keyword) params.set("keyword", keyword)
    if (moduleName) params.set("module", moduleName)
    if (bizType) params.set("biz_type", bizType)
    if (operation) params.set("operation", operation)
    if (typeof result === "number") params.set("result", String(result))
    if (traceId) params.set("trace_id", traceId)
  },
}

export function useOperationLogsController() {

  const [filters, setFilters] = useRouteSearchDraft(filtersSearch)
  const [pagination, setPagination] = useRouteSearchState(paginationSearch)
  const [detail, setDetail] = useState<OperationLogDetailState>(
    DEFAULT_DETAIL_STATE
  )

  const debouncedFilters = useDebouncedValue(filters, 300)

  const pageParams = useMemo<PageOperationLogParam>(
    () => ({
      keyword: getStringFilterValue(debouncedFilters, "keyword"),
      module: getStringFilterValue(debouncedFilters, "module"),
      biz_type: getStringFilterValue(debouncedFilters, "biz_type"),
      operation: getStringFilterValue(debouncedFilters, "operation"),
      result: getNumberFilterValue(debouncedFilters, "result"),
      trace_id: getStringFilterValue(debouncedFilters, "trace_id"),
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [debouncedFilters, pagination.pageIndex, pagination.pageSize]
  )


  const logsQuery = useQuery({
    enabled: filters === debouncedFilters,
    queryKey: ["logs", "operation", pageParams],
    queryFn: () => operationLogApi.page(pageParams),
    placeholderData: keepPreviousData,
  })

  const handleFiltersChange = useCallback(
    (nextFilters: Filter<OperationLogsFilterValue>[]) => {
      setFilters(nextFilters)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    [setFilters, setPagination]
  )

  const clearFilters = useCallback(() => {
    setFilters([])
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [setFilters, setPagination])

  const openDetail = useCallback((log: OperationLogData) => {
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
