"use client"

import { ReactNode, useEffect } from "react"
import { redirectToSigninWithCurrentPath } from "@/shared/routing/return-to"
import { useAuthVerification } from "../model/use-auth-verification"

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
  const { isLoading, isAuthenticated } = useAuthVerification()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      if (onUnauthorized) {
        onUnauthorized()
      } else {
        redirectToSigninWithCurrentPath()
      }
    }
  }, [isLoading, isAuthenticated, onUnauthorized])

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
