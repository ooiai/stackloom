export interface H5LogoutPorts {
  logoutRemote(): Promise<void>
  clearSession(): void
  navigateToSignin(): void
}

export async function executeH5Logout({
  logoutRemote,
  clearSession,
  navigateToSignin,
}: H5LogoutPorts) {
  try {
    await logoutRemote()
  } finally {
    clearSession()
    navigateToSignin()
  }
}
