export interface AuthTokenResult {
  access_token: string
  expires_at: number
  refresh_token: string
  refresh_expires_at: number
}

export interface QuerySigninTenantsParam {
  account: string
  password: string
  code: string
}

export interface AccountSigninParam extends QuerySigninTenantsParam {
  membership_id: string
  tenant_id: string
}

export interface SwitchTenantAuthParam {
  membership_id: string
  tenant_id: string
}

export interface RefreshTokenParam {
  access_token?: string
  refresh_token: string
}

export interface SigninTenantOption {
  membership_id: string
  tenant_id: string
  tenant_name: string
  display_name?: string | null
  status: number
  user_id: string
  username: string
  nickname?: string | null
  role_ids: string[]
  role_names: string[]
  role_codes: string[]
}
