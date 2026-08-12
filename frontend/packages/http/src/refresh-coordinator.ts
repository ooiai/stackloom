export type RefreshAccessToken = () => Promise<string | null>

export function createRefreshCoordinator(
  refreshAccessToken: RefreshAccessToken,
  onFailure?: () => void | Promise<void>
): RefreshAccessToken {
  let inFlight: Promise<string | null> | null = null

  return () => {
    if (!inFlight) {
      inFlight = refreshAccessToken()
        .then(async (token) => {
          if (!token) await onFailure?.()
          return token
        })
        .catch(async (error: unknown) => {
          await onFailure?.()
          throw error
        })
        .finally(() => {
          inFlight = null
        })
    }

    return inFlight
  }
}
