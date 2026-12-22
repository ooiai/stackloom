# Frontend contracts and types

API request/response types live beside their owning `api/*.api.ts` in `api/*.contracts.ts`. Reusable entity contracts belong to the entity slice; cross-app protocol types belong to the existing shared package. Do not restore a global types bucket or import another feature's private contracts.

References: `frontend/apps/web/src/features/user-management/api/user.contracts.ts`, `frontend/apps/web/src/entities/account/api/account.contracts.ts`, `frontend/apps/h5/src/features/account/api/account.contracts.ts`, `frontend/packages/auth/src/contracts.ts`.

## Wire fidelity

- Backend entity IDs are opaque `string`; arrays use `string[]`. Preserve nullability for optional parent/tenant/membership IDs. Never parse, compare numerically or decode IDs in the frontend.
- Counts, pagination sizes and statuses remain their actual numeric/enum types. Do not stringify every number because IDs use strings.
- Use the backend's actual snake_case field names; preserve deliberate third-party or existing wire exceptions. Avoid broad casing conversion.
- Preserve `items`/`total`, void mutation responses and endpoint-specific payloads. Inspect request/response DTOs rather than guessing from an entity name.
- Omit unchanged values, send null only for supported clear semantics and preserve meaningful empty arrays. Do not collapse null, empty and absent values in a generic payload normalizer.

For example, `user.contracts.ts` re-exports `UserData` from `@/entities/account` and defines distinct create, update, assignment and form types. Update allows nullable `avatar_url`, create accepts an optional string, and role assignment takes `role_ids`. Verify omitted, clear and replace behavior against the [backend DTO](../../backend/rules/error-serde.md) and repository before changing mappings. A required create password and an unchanged edit password have different payloads.

Keep form/view types private to the feature, including existing form types alongside API contracts. CamelCase is acceptable for local values with explicit payload mapping. Do not export form internals as shared wire contracts. Avoid `any` or casts that conceal a backend mismatch; normalize untrusted data at its actual boundary when needed.

Ambient declarations stay in the app's `src/app/types/`. Slice public indexes expose only types needed by valid consumers. A type-only import still obeys app/slice/package dependency rules.
