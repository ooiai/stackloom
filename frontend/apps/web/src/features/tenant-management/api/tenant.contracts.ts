import type {
  TenantData,
  TenantStatus,
  TenantTreeNodeData,
} from "@/entities/tenant"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { TenantData, TenantStatus, TenantTreeNodeData } from "@/entities/tenant"

export type TenantMutateMode = "create" | "update"

export interface GetTenantParam {
  id: string
}

export interface PageTenantParam {
  keyword?: string
  status?: TenantStatus
  limit?: number
  offset?: number
}

export interface TreeTenantParam {
  keyword?: string
  status?: TenantStatus
}

export interface ChildrenTenantParam {
  parent_id?: string | null
  keyword?: string
  status?: TenantStatus
  limit?: number
  offset?: number
}

export interface TenantAncestorsParam {
  id: string
}

export interface CreateTenantParam {
  parent_id?: string | null
  slug: string
  name: string
  description?: string
  owner_user_id?: string | null
  status: TenantStatus
  plan_code?: string
  logo_url?: string | null
  expired_at?: string | null
}

export interface UpdateTenantParam {
  id: string
  parent_id?: string | null
  slug?: string
  name?: string
  description?: string
  owner_user_id?: string | null
  status?: TenantStatus
  plan_code?: string
  logo_url?: string | null
  expired_at?: string | null
}

export interface DeleteTenantParam {
  ids: string[]
}

export interface TenantFormValues {
  parent_id?: string | null
  slug: string
  name: string
  description: string
  owner_user_id: string
  status: TenantStatus
  plan_code: string
  logo_url: string
  expired_at: string
}

export type PaginateTenant = PaginateResponse<TenantData>
export type TenantTreeResponse = { items: TenantTreeNodeData[] }
export type TenantChildrenResponse = { items: TenantData[]; total: number }
export type TenantAncestorsResponse = { items: TenantData[] }
