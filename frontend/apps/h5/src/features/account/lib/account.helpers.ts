export interface H5LogoutPorts {
  logoutRemote(): Promise<void>
  clearSession(): void
  navigateToSignin(): void
  isCurrentSession?(): boolean
}

export async function executeH5Logout({
  logoutRemote,
  clearSession,
  navigateToSignin,
  isCurrentSession,
}: H5LogoutPorts) {
  try {
    await logoutRemote()
  } finally {
    if (isCurrentSession?.() !== false) {
      clearSession()
      navigateToSignin()
    }
  }
}
