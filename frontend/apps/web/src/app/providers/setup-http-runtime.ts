"use client"
import { useEffect } from "react"
import { setErrorHandler } from "@/shared/api/http/client"
import {
  defaultHandleAxiosError,
  useAxiosErrorHandler,
} from "@/shared/api/http/errors"

// Component to setup axios error handling with proper hooks
export const AxiosErrorHandler: React.FC = () => {
  const { handleAxiosError } = useAxiosErrorHandler()

  useEffect(() => {
    setErrorHandler(handleAxiosError)
    return () => setErrorHandler(defaultHandleAxiosError)
  }, [handleAxiosError])

  return null
}
