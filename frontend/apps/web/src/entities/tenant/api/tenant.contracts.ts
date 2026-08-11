export type TenantStatus = 0 | 1 | 2

export interface MyTenantData {
  membership_id: string
  id: string
  name: string
  slug: string
  plan_code: string | null
  is_default: boolean
  is_current: boolean
  role_names: string[]
}

export interface TenantData {
  id: string
  parent_id: string | null
  slug: string
  name: string
  description: string | null
  owner_user_id: string | null
  status: TenantStatus
  plan_code: string | null
  logo_url: string | null
  expired_at: string | null
  created_at: string
  updated_at: string
  has_children: boolean
}

export interface TenantTreeNodeData extends TenantData {
  children: TenantTreeNodeData[]
}

export interface TenantInvitation {
  tenant_id: string
  tenant_name: string
  tenant_slug: string
}
