# Shared shadcn primitives

Primitives live in `frontend/packages/ui/src/components/ui/` and are consumed through `@ooiai/stackloom-ui/components/ui/*`. Read the owning `components.json`, package exports and wrapper implementation before adding or changing a primitive.

The current configuration uses `base-nova`, `mist` and Base UI. Do not copy Radix `asChild` props into a Base UI component; use the supported `render`/`nativeButton` contract where appropriate. Preserve focus, refs, event composition, ARIA state and portal behavior when changing wrappers.

Reuse existing Button, Field, Input, Sheet, Dialog and related primitives. If a missing primitive is needed, use the configured registry/CLI in the correct workspace location and inspect generated changes; do not run a forced overwrite or blanket upgrade. Shared primitive changes affect both apps and need direct-consumer review.

Features own business layout and form orchestration. Web CRUD uses TanStack Form; field invalid state comes from actual form metadata. H5 keeps its current controlled form behavior unless its form mechanism is intentionally changed. Shared UI does not import app APIs, messages or permission maps.

Prefer semantic primitives to visual imitations. A native element remains appropriate where it fulfills semantics the wrapper does not provide. Do not add a feature-local copy of a shared primitive to avoid understanding its API.
