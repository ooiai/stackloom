# Shared presentation components

`frontend/packages/ui/src/components/topui/` owns reusable presentation such as `management-page-header.tsx`, `entity-name-cell.tsx`, `entity-empty-state.tsx`, `detail-sheet.tsx`, `label-field.tsx`, spinners and `icon.tsx`. Use the declared `@ooiai/stackloom-ui/components/topui/*` exports.

These components are app-neutral. Supply labels, values and callbacks rather than importing Web/H5 stores, routes, messages or permission policy. Business UI belongs in its feature; app chrome belongs in widgets. Generic primitives remain in ui/reui.

Extract a topui component only when real reuse or a clear existing shared responsibility supports it. Do not add speculative universal props for a single feature. Preserve shared accessibility and styling contracts; feature-specific customization should not silently change all consumers.

## Icons and charts

- For backend-supplied icon names, `icon.tsx` maps explicit `lucide-react/icons/<slug>` imports to known component names. Unknown names render the supplied fallback (default `null`). Check a known and an unknown menu icon. Avoid importing the complete library for runtime lookup. From `frontend/` use `pnpm --filter @ooiai/stackloom-ui analyze:icons` and its `check:boundaries` script for resolver changes.
- For Recharts, inspect existing analytics and monitoring views before introducing another chart abstraction. For a ranked list see `frontend/apps/web/src/features/system-monitoring/ui/monitor-top-endpoints.tsx` and the protected Tremor `BarList` export. Keep units, time windows, stable series keys, missing samples versus real zeroes, and localized empty values in the feature. Check narrow widths and long endpoint names.
