/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH_PREFIX?: string
  readonly VITE_STACKLOOM_BASE_URL?: string
  readonly VITE_STACKLOOM_OSS_URL?: string
  readonly VITE_STACKLOOM_SIGNATURE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
