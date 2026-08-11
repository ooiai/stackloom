"use client"

import { EntityMutateSheetHeader } from "@ooiai/stackloom-ui/components/topui/entity-mutate-sheet-header"

interface TenantMutateSheetHeaderProps {
  title: string
  description: string
}

export function TenantMutateSheetHeader({
  title,
  description,
}: TenantMutateSheetHeaderProps) {
  return (
    <EntityMutateSheetHeader title={title} description={description} />
  )
}
