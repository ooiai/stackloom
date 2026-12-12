"use client"

import { ReactNode, useEffect } from "react"
import { useNavigate } from "@tanstack/react-router"
import { useAuthVerification } from "../model/use-auth-verification"
import { ROUTER_ENUM } from "@/shared/config/enums"

interface ProtectedPageWrapperProps {
  children: ReactNode
  /**
   * Fallback loading component to display while verifying auth.
   * If not provided, a default spinner is shown.
   */
  loadingComponent?: ReactNode
  /**
   * Custom behavior when user is not authenticated.
   * If not provided, redirects to /signin
   */
  onUnauthorized?: () => void
}

/**
 * Component wrapper for pages that require authentication.
 * Displays loading state while verifying auth, then either shows content or redirects.
 *
 * Usage:
 * ```tsx
 * export default function ProtectedPage() {
 *   return (
 *     <ProtectedPageWrapper>
 *       <YourPageContent />
 *     </ProtectedPageWrapper>
 *   )
 * }
 * ```
 */
export function ProtectedPageWrapper({
  children,
  loadingComponent,
  onUnauthorized,
}: ProtectedPageWrapperProps) {
  const navigate = useNavigate()
  const { isLoading, isAuthenticated } = useAuthVerification()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      if (onUnauthorized) {
        onUnauthorized()
      } else {
        void navigate({ to: ROUTER_ENUM.SIGNIN, search: {}, replace: true })
      }
    }
  }, [isLoading, isAuthenticated, navigate, onUnauthorized])

  // While loading, show loading component or nothing (let loading.tsx handle it)
  if (isLoading) {
    return loadingComponent || null
  }

  // If not authenticated, don't render content (redirect will happen in useEffect)
  if (!isAuthenticated) {
    return loadingComponent || null
  }

  // Render protected content
  return <>{children}</>
}
