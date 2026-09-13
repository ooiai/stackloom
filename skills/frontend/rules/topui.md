# Shared presentation components

`frontend/packages/ui/src/components/topui/` owns reusable presentation such as `management-page-header.tsx`, `entity-name-cell.tsx`, `entity-empty-state.tsx`, `detail-sheet.tsx`, `label-field.tsx`, spinners and `icon.tsx`. Use the declared `@ooiai/stackloom-ui/components/topui/*` exports.

These components are app-neutral. Supply labels, values and callbacks rather than importing Web/H5 stores, routes, messages or permission policy. Business UI belongs in its feature; app chrome belongs in widgets. Generic primitives remain in ui/reui.

Extract a topui component only when real reuse or a clear existing shared responsibility supports it. Do not add speculative universal props for a single feature. Preserve shared accessibility and styling contracts; feature-specific customization should not silently change all consumers.

Dynamic icons use the existing `icon.tsx` resolver; inspect its fallback and loading behavior before changing registry names or imports. Do not eagerly pull an entire icon library into a mobile bundle. The UI package has `analyze:icons` and boundary checks for relevant changes; run them only when that uncertainty is affected.
