import { post } from "@/shared/api/http/client"
import type { PaginateResponse } from "@/shared/api/pagination"
import type { HeaderContextData, UpdateUserProfileParam, UserProfileData } from "./account.contracts"
import type { UserData, UserStatus } from "./account.contracts"

export const accountApi = {
  getHeaderContext: (): Promise<HeaderContextData> => post("/apiv1/shared/common/header_context", {}),
  getProfile: (signal?: AbortSignal): Promise<UserProfileData> => post("/apiv1/shared/profile/get", {}, { signal }),
  updateProfile: (params: UpdateUserProfileParam): Promise<UserProfileData> => post("/apiv1/shared/profile/update", params),
  listDirectoryUsers: (params: {
    keyword?: string
    status?: UserStatus
    limit?: number
    offset?: number
  }): Promise<PaginateResponse<UserData>> =>
    post("/apiv1/base/users/page", params),
}
