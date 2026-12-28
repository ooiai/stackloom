import type {
  UserData,
  UserGender,
  UserStatus,
} from "@/entities/account"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { UserData, UserGender, UserStatus } from "@/entities/account"

export type UserMutateMode = "create" | "update"

export interface GetUserParam {
  id: string
}

export interface PageUserParam {
  keyword?: string
  status?: UserStatus
  limit?: number
  offset?: number
}

export interface CreateUserParam {
  username: string
  email?: string
  phone?: string
  password_hash: string
  nickname?: string
  avatar_url?: string
  gender: UserGender
  status: UserStatus
  bio?: string
}

export interface UpdateUserParam {
  id: string
  email?: string | null
  phone?: string | null
  password_hash?: string
  nickname?: string | null
  avatar_url?: string | null
  gender?: UserGender
  status?: UserStatus
  bio?: string | null
}

export interface DeleteUserParam {
  ids: string[]
}

export interface UserRoleItemData {
  id: string
  tenant_id: string | null
  parent_id: string | null
  code: string
  name: string
  description: string | null
  is_builtin: boolean
  sort: number
  is_assigned: boolean
}

export interface GetUserRolesParam {
  user_id: string
  tenant_id: string
  session_tenant_id: string
}

export interface AssignUserRolesParam extends GetUserRolesParam {
  add_to_tenant?: boolean
  role_ids: string[]
}

export interface UserRolesResponse {
  membership_status: 0 | 1 | 2 | null
  can_select_tenant: boolean
  items: UserRoleItemData[]
}

export interface UserFormValues {
  username: string
  email: string
  phone: string
  password: string
  nickname: string
  avatar_url: string
  gender: UserGender
  status: UserStatus
  bio: string
}

export type PaginateUser = PaginateResponse<UserData>
