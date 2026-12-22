# Object references, uploads and storage administration

Identify the operation before importing an SDK or changing an API. A persisted key, a public display URL and a temporary signed URL have different lifetimes.

| Operation | Entry point | Contract |
| --- | --- | --- |
| Render an existing reference | `frontend/packages/object-storage/src/object-ref.ts`, Web `src/shared/api/object-storage/object-ref.ts`, H5 `src/shared/api/object-storage.ts` | Use the owning app's OSS URL and the public `@ooiai/stackloom-object-storage/object-ref` export. Preserve supported legacy URLs. |
| Accept a stored field | `backend/crates/api-http/src/object_storage.rs` and the owning DTO | Validate paths and the configured URL prefixes. Preserve optional/null handling, e.g. user avatar updates. |
| Issue credentials or sign a URL | `frontend/packages/object-storage/src/api.ts` → `backend/crates/api-http/src/system/aws/` | Use configured HTTP and `/apiv1/sys/aws` operations. Remote image/object ingestion has separate endpoints. |
| Upload browser files | Web `src/shared/api/object-storage/use-object-storage.ts` → `frontend/packages/object-storage/src/uploader.ts` | Use `createAwsS3Uploader` with issued credentials. Preserve endpoint, bucket, path style, key strategy, checksum, part size and progress callbacks. |
| Admin storage browser | `frontend/apps/web/src/features/storage-browser/` → `backend/crates/api-http/src/base/storage/` | Uses `/apiv1/base/storage/get`, `/page` and `/sign` with feature-owned search, preview and detail state. |

Keep credential issuance, SDK completion and the subsequent business save distinct. The uploader returns a path, checksum, name, ETag and string size. Use the field required by the DTO. Avoid persisting expiring URLs or logging credentials and signed queries. If a save fails after transfer, follow the existing ownership and retry contract before considering cleanup.

Check `pnpm --filter @ooiai/stackloom-object-storage test` from `frontend/` for reference and injected uploader behavior. For DTO changes include a representative old reference and the supported clear semantics. For a live transfer claim verify an authorized destination, completed upload and the resulting saved reference separately. UI preview alone proves none of those writes.
