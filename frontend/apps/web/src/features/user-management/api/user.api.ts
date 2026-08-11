import { post } from "@/shared/api/http/client"
import type { UserData } from "@/entities/account"
import type {
  AssignUserRolesParam,
  CreateUserParam,
  DeleteUserParam,
  GetUserParam,
  GetUserRolesParam,
  PageUserParam,
  PaginateUser,
  UpdateUserParam,
  UserRolesResponse,
} from "./user.contracts"

const prefix = "/apiv1/base/users"
export const userApi = {
  create: (params: CreateUserParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetUserParam): Promise<UserData> => post(`${prefix}/get`, params),
  page: (params: PageUserParam): Promise<PaginateUser> => post(`${prefix}/page`, params),
  update: (params: UpdateUserParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => {
    const params: DeleteUserParam = { ids }
    return post(`${prefix}/remove`, params)
  },
  getRoles: (params: GetUserRolesParam): Promise<UserRolesResponse> => post(`${prefix}/get_roles`, params),
  assignRoles: (params: AssignUserRolesParam): Promise<void> => post(`${prefix}/assign_roles`, params),
}
