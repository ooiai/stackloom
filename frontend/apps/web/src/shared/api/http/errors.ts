"use client"

import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import { createBrowserTokenStore } from "@ooiai/stackloom-auth/token-store"
import type {
  HttpErrorHandler,
  NormalizedHttpError,
} from "@ooiai/stackloom-http"
import { toast } from "sonner"

import { useI18n } from "@/shared/i18n/provider"
import { redirectToSigninWithCurrentPath } from "@/shared/routing/return-to"
import { BizErrorCode, HttpStatusCode } from "./status"

export interface ErrorResponse {
  code: BizErrorCode
  message: string
  data: unknown
  error_key?: string
}

const webTokenStore = createBrowserTokenStore(STACKLOOM_WEB_AUTH_PROFILE)

export const isAuthError = (error: NormalizedHttpError): boolean =>
  error.status === HttpStatusCode.UNAUTHORIZED ||
  error.code === BizErrorCode.UNAUTHORIZED

export const isValidationError = (error: NormalizedHttpError): boolean =>
  error.status === HttpStatusCode.UNPROCESSABLE_ENTITY ||
  error.code === BizErrorCode.VALIDATION_ERROR

export const isForbiddenError = (error: NormalizedHttpError): boolean =>
  error.status === HttpStatusCode.FORBIDDEN ||
  error.code === BizErrorCode.FORBIDDEN

export const isRateLimitError = (error: NormalizedHttpError): boolean =>
  error.status === HttpStatusCode.TOO_MANY_REQUESTS ||
  error.code === BizErrorCode.RATE_LIMIT

function clearWebAuthentication() {
  webTokenStore.clear()
  redirectToSigninWithCurrentPath()
}

export function useAxiosErrorHandler(): { handleAxiosError: HttpErrorHandler } {
  const { t } = useI18n()

  const handleBizError = (error: NormalizedHttpError) => {
    if (error.errorKey) {
      toast.warning(t(error.errorKey))
      return
    }

    switch (error.code) {
      case BizErrorCode.VALIDATION_ERROR:
        toast.warning(t("errors.http.validation"))
        break
      case BizErrorCode.UNAUTHORIZED:
        toast.warning(t("errors.http.unauthorized"))
        clearWebAuthentication()
        break
      case BizErrorCode.FORBIDDEN:
        toast.warning(t("errors.http.forbidden"))
        break
      case BizErrorCode.NOT_FOUND:
        toast.warning(t("errors.http.notFound"))
        break
      case BizErrorCode.TOKEN_EXPIRED:
        toast.warning(t("errors.http.tokenExpired"))
        break
      case BizErrorCode.CONFLICT:
        toast.warning(t("errors.http.conflict"))
        break
      case BizErrorCode.BIZ_CLIENT_ERROR:
        toast.warning(t("errors.http.clientError"))
        break
      case BizErrorCode.BIZ_DATA_ERROR:
        toast.warning(t("errors.http.dataConflict"))
        break
      case BizErrorCode.UNPROCESSABLE_ENTITY:
        toast.warning(t("errors.http.unprocessableEntity"))
        break
      case BizErrorCode.RATE_LIMIT:
        toast.warning(t("errors.http.rateLimit"))
        break
      case BizErrorCode.EASTER_EGG:
        toast.warning(t("errors.http.easterEgg"))
        break
      case BizErrorCode.DB_ERROR:
        toast.error(t("errors.http.database"))
        break
      case BizErrorCode.REDIS_ERROR:
        toast.error(t("errors.http.redis"))
        break
      case BizErrorCode.MQ_ERROR:
        toast.error(t("errors.http.messageQueue"))
        break
      case BizErrorCode.EXTERNAL_ERROR:
        toast.error(t("errors.http.external"))
        break
      case BizErrorCode.INTERNAL_ERROR:
        toast.error(t("errors.http.internal"))
        break
      default:
        toast.error(t("errors.http.unknown"))
    }
  }

  const handleHttpError = (error: NormalizedHttpError) => {
    switch (error.status) {
      case HttpStatusCode.BAD_REQUEST:
        toast.error(t("errors.http.badRequest"))
        break
      case HttpStatusCode.UNAUTHORIZED:
        toast.error(t("errors.http.unauthorized"))
        clearWebAuthentication()
        break
      case HttpStatusCode.FORBIDDEN:
        toast.error(t("errors.http.forbidden"))
        break
      case HttpStatusCode.NOT_FOUND:
        toast.error(t("errors.http.notFound"))
        break
      case HttpStatusCode.CONFLICT:
        toast.error(t("errors.http.conflict"))
        break
      case HttpStatusCode.EXPECTATION_FAILED:
        toast.error(t("errors.http.clientError"))
        break
      case HttpStatusCode.UNPROCESSABLE_ENTITY:
        toast.error(t("errors.http.unprocessableEntity"))
        break
      case HttpStatusCode.TOO_MANY_REQUESTS:
        toast.error(t("errors.http.rateLimit"))
        break
      case HttpStatusCode.IM_A_TEAPOT:
        toast.error(t("errors.http.easterEgg"))
        break
      case HttpStatusCode.INTERNAL_SERVER_ERROR:
        toast.error(t("errors.http.internal"))
        break
      default:
        toast.error(t("errors.http.network"))
    }
  }

  const handleAxiosError: HttpErrorHandler = (error) => {
    if (typeof error.code === "number") {
      handleBizError(error)
    } else {
      handleHttpError(error)
    }
    console.debug("Axios API Error:", {
      status: error.status,
      bizCode: error.code,
      message: error.message,
      url: error.url,
      method: error.method,
    })
  }

  return { handleAxiosError }
}

export const defaultHandleAxiosError: HttpErrorHandler = (error, cause) => {
  if (error.kind === "network") {
    console.error("Network Error:", cause)
  } else if (error.kind === "request") {
    console.error("Request Config Error:", cause)
  } else {
    console.error("Axios API Error:", {
      status: error.status,
      bizCode: error.code,
      message: error.message,
      url: error.url,
      method: error.method,
    })
  }
}
