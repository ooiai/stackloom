# Frontend helper placement

Choose the narrowest owner that can reuse the code:

| Code | Destination |
| --- | --- |
| One feature's mapper, schema, payload builder, or hook | that app's `features/<feature>/lib` or `model` |
| One entity's state/helper | that app's `entities/<entity>/` |
| One app's runtime, routing, config, or utility | that app's `shared/` |
| Focused capability used by Web and H5 | the matching `packages/{auth,http,i18n,object-storage,toolkit,ui}` package |

Do not create `frontend/shared`, `packages/shared`, or an app-root dumping-ground
for unrelated helpers. A reusable package must have one capability and public
exports; it cannot import an application's `src` files. Feature helpers are not
cross-app APIs.

Use `@ooiai/stackloom-toolkit` for generic utilities, not application-specific
policy. Keep Web/H5 routing, runtime configuration, UI composition, and locale
catalogs in their owning application.
