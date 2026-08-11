"use client"

import { EntityMutateSheetHeader } from "@ooiai/stackloom-ui/components/topui/entity-mutate-sheet-header"

export function DictMutateSheetHeader({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return <EntityMutateSheetHeader title={title} description={description} />
}
