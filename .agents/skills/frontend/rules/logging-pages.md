# Logging feature pages

Place a logging capability in the owning application's
`src/features/log-explorer/` (or the feature name already used by that app),
with endpoint contracts in its `api`, orchestration in `model`, and views in
`ui`. Keep routes thin and compose the feature public API from `src/routes/`.

For maintenance views, support pagination, filters, and a focused detail view;
keep trace/request identifiers copyable and render status with clear badges.
Localize labels in the owning app's message catalog. Do not import another
application's logging feature, runtime, or messages.
