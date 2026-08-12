# Frontend types

Keep product-specific request/response contracts beside their owning app feature
or entity: `apps/<app>/src/features/<feature>/api/` or
`apps/<app>/src/entities/<entity>/api/`. Keep feature-private view types beside
the feature that consumes them.

Put only framework-neutral reusable contracts in a focused package. Packages do
not import application source. Frontend backend IDs remain opaque `string` values
and API-facing property names match the backend JSON contract.

Do not copy a Web contract into H5 by source import. If the contract is truly
shared, expose it from its focused capability package; otherwise keep each app's
contract local.
