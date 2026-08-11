"use client"

import { EntityMutateSheetHeader } from "@ooiai/stackloom-ui/components/topui/entity-mutate-sheet-header"

interface PermMutateSheetHeaderProps {
  title: string
  description: string
}

export function PermMutateSheetHeader({
  title,
  description,
}: PermMutateSheetHeaderProps) {
  return (
    <EntityMutateSheetHeader title={title} description={description} />
  )
}
