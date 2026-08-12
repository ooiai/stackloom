import { createObjectStorageApi } from "@ooiai/stackloom-object-storage"
import type { HttpClient } from "@ooiai/stackloom-http"

import { del, get, post, put } from "@/shared/api/http/client"

const http: HttpClient = { get, post, put, delete: del }

export const objectStorageApi = createObjectStorageApi(http)
