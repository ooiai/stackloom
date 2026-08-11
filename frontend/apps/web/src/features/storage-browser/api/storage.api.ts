import { post } from "@/shared/api/http/client"
import type {
  GetStorageResult,
  PageStorageParam,
  PageStorageResult,
  SignStorageParam,
  SignStorageResult,
} from "@/features/storage-browser/api/storage.contracts"

const BASE_STORAGE_API_PREFIX = "/apiv1/base/storage"

export const storageApi = {
  get: async (): Promise<GetStorageResult> => {
    return post(`${BASE_STORAGE_API_PREFIX}/get`, {})
  },
  page: async (params: PageStorageParam): Promise<PageStorageResult> => {
    return post(`${BASE_STORAGE_API_PREFIX}/page`, params)
  },
  sign: async (params: SignStorageParam): Promise<SignStorageResult> => {
    return post(`${BASE_STORAGE_API_PREFIX}/sign`, params)
  },
}
