"use client"

import { EntityMutateSheetHeader } from "@ooiai/stackloom-ui/components/topui/entity-mutate-sheet-header"

interface RoleMutateSheetHeaderProps {
  title: string
  description: string
}

export function RoleMutateSheetHeader({
  title,
  description,
}: RoleMutateSheetHeaderProps) {
  return (
    <EntityMutateSheetHeader title={title} description={description} />
  )
}
