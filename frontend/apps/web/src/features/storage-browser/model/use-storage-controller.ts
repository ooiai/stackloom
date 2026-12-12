"use client"

import { useCallback, useMemo, useState } from "react"

import { useCopyToClipboard } from "@/shared/lib/clipboard/use-copy-to-clipboard"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import { storageApi } from "@/features/storage-browser/api/storage.api"
import type { StorageProviderData } from "@/features/storage-browser/api/storage.contracts"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { useRouteSearchDraft, useRouteSearchState } from "@/shared/routing/use-route-search-state"
import { toast } from "sonner"
import { providerSearch, prefixSearch, sizeSearch } from "./storage-search"
import {
  DEFAULT_STORAGE_PAGE_SIZE,
  type StorageRowData,
  findStorageProviderLabel,
  normalizeStoragePrefix,
  toStorageRows,
} from "@/features/storage-browser/lib/storage.helpers"
import { useI18n } from "@/shared/i18n/provider"

interface StorageDetailState {
  open: boolean
  item: StorageRowData | null
}

interface StorageImagePreviewState {
  open: boolean
  item: StorageRowData | null
  signedUrl: string | null
}

const DEFAULT_DETAIL_STATE: StorageDetailState = {
  open: false,
  item: null,
}

const DEFAULT_IMAGE_PREVIEW_STATE: StorageImagePreviewState = {
  open: false,
  item: null,
  signedUrl: null,
}

export function useStorageController() {
  const { t } = useI18n()

  const [provider, setProvider] = useRouteSearchState(providerSearch)
  const [prefix, setPrefix] = useRouteSearchDraft(prefixSearch)
  const [pageSize, setPageSize] = useRouteSearchState(sizeSearch)
  const [pageIndex, setPageIndex] = useState(0)
  const [tokens, setTokens] = useState<Array<string | null>>([null])
  const [detail, setDetail] = useState<StorageDetailState>(DEFAULT_DETAIL_STATE)
  const [imagePreview, setImagePreview] = useState<StorageImagePreviewState>(
    DEFAULT_IMAGE_PREVIEW_STATE
  )

  const debouncedPrefix = useDebouncedValue(prefix, 300)
  const normalizedPrefix = useMemo(
    () => normalizeStoragePrefix(debouncedPrefix),
    [debouncedPrefix]
  )

  const metaQuery = useQuery({
    queryKey: ["storage", "meta"],
    queryFn: () => storageApi.get(),
  })

  const providers = useMemo(
    () => metaQuery.data?.providers ?? [],
    [metaQuery.data?.providers]
  )
  const defaultProvider = metaQuery.data?.default_provider ?? ""
  const effectiveProvider = useMemo(() => {
    const isKnown = providers.some((item) => item.code === provider)
    if (provider && isKnown) {
      return provider
    }

    return defaultProvider
  }, [defaultProvider, provider, providers])


  // Cursor tokens belong to one provider/prefix/size, including history navigation.
  const cursorScope = JSON.stringify([effectiveProvider, normalizedPrefix, pageSize])
  const [previousCursorScope, setPreviousCursorScope] = useState(cursorScope)
  const scopeChanged = previousCursorScope !== cursorScope
  if (scopeChanged) {
    setPreviousCursorScope(cursorScope)
    setPageIndex(0)
    setTokens([null])
  }
  const currentToken = scopeChanged ? undefined : tokens[pageIndex] ?? undefined

  const pageQuery = useQuery({
    enabled: Boolean(effectiveProvider) && prefix === debouncedPrefix,
    queryKey: [
      "storage",
      "page",
      effectiveProvider,
      normalizedPrefix,
      currentToken,
      pageSize,
    ],
    queryFn: () =>
      storageApi.page({
        provider: effectiveProvider,
        prefix: normalizedPrefix,
        continuation_token: currentToken,
        page_size: pageSize,
      }),
    placeholderData: keepPreviousData,
  })

  const signMutation = useMutation({
    mutationFn: storageApi.sign,
  })

  const copyKeyClipboard = useCopyToClipboard({
    onCopy: () => {
      toast.success(t("storage.toast.keyCopied"))
    },
  })
  const copyUrlClipboard = useCopyToClipboard({
    onCopy: () => {
      toast.success(t("storage.toast.urlCopied"))
    },
  })

  const items = useMemo(
    () => toStorageRows(pageQuery.data?.items ?? []),
    [pageQuery.data?.items]
  )

  const resetPagination = useCallback(() => {
    setPageIndex(0)
    setTokens([null])
  }, [])

  const openDetail = useCallback((item: StorageRowData) => {
    setDetail({
      open: true,
      item,
    })
  }, [])

  const closeDetail = useCallback(() => {
    setDetail(DEFAULT_DETAIL_STATE)
  }, [])

  const closeImagePreview = useCallback(() => {
    setImagePreview(DEFAULT_IMAGE_PREVIEW_STATE)
  }, [])

  const copyKey = useCallback(
    (item: StorageRowData) => {
      copyKeyClipboard.copy(item.key)
    },
    [copyKeyClipboard]
  )

  const copyUrl = useCallback(
    (item: StorageRowData) => {
      copyUrlClipboard.copy(item.public_url)
    },
    [copyUrlClipboard]
  )

  const preview = useCallback(
    async (item: StorageRowData) => {
      try {
        const result = await signMutation.mutateAsync({
          provider: item.provider,
          bucket: item.bucket,
          key: item.key,
        })
        setImagePreview({
          open: true,
          item,
          signedUrl: result.signed_url,
        })
      } catch (error) {
        console.error("[storage preview]", error)
        toast.error(t("storage.toast.previewFailed"))
      }
    },
    [signMutation, t]
  )

  const prevPage = useCallback(() => {
    setPageIndex((current) => Math.max(0, current - 1))
  }, [])

  const nextPage = useCallback(() => {
    const nextToken = pageQuery.data?.next_token
    if (!nextToken) {
      return
    }

    setTokens((current) => {
      const nextTokens = current.slice(0, pageIndex + 1)
      nextTokens.push(nextToken)
      return nextTokens
    })
    setPageIndex((current) => current + 1)
  }, [pageIndex, pageQuery.data?.next_token])

  const clearFilters = useCallback(() => {
    resetPagination()
    setProvider(defaultProvider)
    setPrefix("")
    setPageSize(DEFAULT_STORAGE_PAGE_SIZE)
  }, [defaultProvider, resetPagination, setProvider, setPrefix, setPageSize])

  const handleProviderChange = useCallback(
    (value: string) => {
      resetPagination()
      setProvider(value)
    },
    [resetPagination, setProvider]
  )

  const handlePrefixChange = useCallback(
    (value: string) => {
      resetPagination()
      setPrefix(value)
    },
    [resetPagination, setPrefix]
  )

  const handlePageSizeChange = useCallback(
    (value: number) => {
      resetPagination()
      setPageSize(value)
    },
    [resetPagination, setPageSize]
  )

  const currentProviderLabel = useMemo(
    () =>
      findStorageProviderLabel(
        providers as StorageProviderData[],
        effectiveProvider
      ),
    [effectiveProvider, providers]
  )
  const currentBucket = pageQuery.data?.provider.bucket ?? ""
  const hasActiveFilters =
    prefix.trim().length > 0 ||
    pageSize !== DEFAULT_STORAGE_PAGE_SIZE ||
    (defaultProvider.length > 0 && effectiveProvider !== defaultProvider)

  return {
    view: {
      providers,
      provider: effectiveProvider,
      prefix,
      pageSize,
      currentBucket,
      hasActiveFilters,
      items,
      totalOnPage: items.length,
      pageIndex,
      isGridLoading: metaQuery.isLoading || pageQuery.isLoading ||
        (Boolean(effectiveProvider) && pageQuery.isPlaceholderData),
      isFetching: pageQuery.isFetching || signMutation.isPending,
      isMetaLoading: metaQuery.isLoading,
      hasNextPage: Boolean(pageQuery.data?.next_token),
      currentProviderLabel,
      onProviderChange: handleProviderChange,
      onPrefixChange: handlePrefixChange,
      onPageSizeChange: handlePageSizeChange,
      onClear: clearFilters,
      onRefresh: () => {
        void Promise.all([metaQuery.refetch(), pageQuery.refetch()])
      },
      onPrevPage: prevPage,
      onNextPage: nextPage,
      onOpenDetail: openDetail,
      onCopyKey: copyKey,
      onCopyUrl: copyUrl,
      onPreview: preview,
    },
    detail: {
      ...detail,
      onClose: closeDetail,
    },
    imagePreview: {
      ...imagePreview,
      onClose: closeImagePreview,
    },
  }
}
