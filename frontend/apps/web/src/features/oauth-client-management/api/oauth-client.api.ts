import { post } from "@/shared/api/http/client"
import type { CreateOAuthClientParam, DeleteOAuthClientParam, GetOAuthClientParam, OAuthClientCreatedData, OAuthClientData, PageOAuthClientParam, PaginateOAuthClient, RotateOAuthClientSecretParam, RotateSecretResult, UpdateOAuthClientParam } from "./oauth-client.contracts"

const prefix = "/apiv1/base/oauth_clients"
export const oauthClientApi = {
  create: (params: CreateOAuthClientParam): Promise<OAuthClientCreatedData> => post(`${prefix}/create`, params),
  get: (params: GetOAuthClientParam): Promise<OAuthClientData> => post(`${prefix}/get`, params),
  page: (params: PageOAuthClientParam): Promise<PaginateOAuthClient> => post(`${prefix}/page`, params),
  update: (params: UpdateOAuthClientParam): Promise<OAuthClientData> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => { const params: DeleteOAuthClientParam = { ids }; return post(`${prefix}/remove`, params) },
  rotateSecret: (params: RotateOAuthClientSecretParam): Promise<RotateSecretResult> => post(`${prefix}/rotate_secret`, params),
}
