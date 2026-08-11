export type UserStatus = 0 | 1 | 2
export type UserGender = 0 | 1 | 2

export interface UserData {
  id: string
  username: string
  email: string | null
  phone: string | null
  nickname: string | null
  avatar_url: string | null
  gender: UserGender
  status: UserStatus
  bio: string | null
  last_login_at: string | null
  last_login_ip: string | null
  created_at: string
  updated_at: string
}

export interface HeaderContextUserData {
  id: string
  username: string
  email: string | null
  phone: string | null
  nickname: string | null
  avatar_url: string | null
  display_name: string | null
  employee_no: string | null
  job_title: string | null
  tenant_name: string
  tenant_id: string
}

export interface HeaderContextData {
  user: HeaderContextUserData
  menu_codes: string[]
  perm_codes: string[]
}

export interface UserProfileData {
  id: string
  username: string
  email: string | null
  phone: string | null
  nickname: string | null
  avatar_url: string | null
  display_name: string | null
  employee_no: string | null
  job_title: string | null
  tenant_id: string
  tenant_name: string
}

export interface UpdateUserProfileParam {
  email?: string | null
  phone?: string | null
  nickname?: string | null
  avatar_url?: string | null
  display_name?: string | null
  employee_no?: string | null
  job_title?: string | null
}
