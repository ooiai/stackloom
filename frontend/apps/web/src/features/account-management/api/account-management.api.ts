import { post } from "@/shared/api/http/client"

import type { ChangePasswordRequest } from "./account-management.contracts"

export const accountManagementApi = {
  changePassword: async (params: ChangePasswordRequest): Promise<void> => {
    await post("/apiv1/auth/signin/change_password", params)
  },
}
