# Sign-in features

Each application owns its sign-in feature in
`apps/<web|h5>/src/features/authentication/` and its authentication routes in
`apps/<web|h5>/src/routes/`. Keep the route thin and expose the feature through
its public `index.ts`.

Keep sign-in UI, controller/model, validation helpers, and app-specific redirect
behavior in the owning app. Compose request transport from
`@ooiai/stackloom-http` and auth contracts from `@ooiai/stackloom-auth`; do not
import another application's session or sign-in source.

Web uses `STACKLOOM_WEB_AUTH_PROFILE` and H5 uses
`STACKLOOM_H5_AUTH_PROFILE`. Each sign-in flow must use its own profile and
token namespace. Preserve the app's existing captcha and tenant/organization
selection behavior when modifying that app's flow.
