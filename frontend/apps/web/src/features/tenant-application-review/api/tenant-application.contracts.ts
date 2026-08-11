import type { UserStatus } from "@/entities/account"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { UserStatus } from "@/entities/account"

export type TenantApplyMembershipStatus = 0 | 1 | 2
export interface TenantApplyData {
  id: string
  user_id: string
  tenant_id: string
  tenant_name: string
  tenant_slug: string
  applicant_username: string
  applicant_name: string | null
  applicant_phone: string | null
  applicant_email: string | null
  applicant_avatar: string | null
  user_status: UserStatus
  membership_status: TenantApplyMembershipStatus
  created_at: string
}
export interface PageTenantApplyParam { status?: TenantApplyMembershipStatus; keyword?: string; limit?: number; offset?: number }
export interface ApproveTenantApplyParam { id: string }
export interface RejectTenantApplyParam { id: string }
export interface BanTenantApplyParam { id: string }
export type PaginateTenantApply = PaginateResponse<TenantApplyData>
