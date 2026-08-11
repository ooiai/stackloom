"use client"

import { EntityMutateSheetHeader } from "@ooiai/stackloom-ui/components/topui/entity-mutate-sheet-header"

interface MenuMutateSheetHeaderProps {
  title: string
  description: string
}

export function MenuMutateSheetHeader({
  title,
  description,
}: MenuMutateSheetHeaderProps) {
  return (
    <EntityMutateSheetHeader title={title} description={description} />
  )
}
