"use client"

import { useMemo, useState, type ReactNode } from "react"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
  type LucideIcon,
} from "lucide-react"
import { Checkbox } from "@ooiai/stackloom-ui/components/reui/checkbox"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { cn } from "@ooiai/stackloom-ui/lib/cn"

interface AssignmentNode {
  id: string
  name: string
  code: string
  description: string | null
  children: AssignmentNode[]
}

// Read bottom-up. A saved parent never implicitly grants new children.
export function getTreeChecks(
  tree: AssignmentNode[],
  selectedIds: ReadonlySet<string>
) {
  const checked = new Set<string>()
  const mixed = new Set<string>()

  function visit(node: AssignmentNode) {
    const { id, children } = node
    if (!children.length) {
      if (selectedIds.has(id)) checked.add(id)
      return
    }
    children.forEach(visit)
    if (children.every((child) => checked.has(child.id))) {
      checked.add(id)
    } else if (
      selectedIds.has(id) ||
      children.some((child) => mixed.has(child.id) || checked.has(child.id))
    ) {
      mixed.add(id)
    }
  }

  tree.forEach(visit)
  return { checked, mixed }
}

interface AssignmentTreeProps {
  tree: AssignmentNode[]
  selectedIds: Set<string>
  onChange: (ids: Set<string>) => void
  leafIcon: LucideIcon
  label?: string
  showCode?: boolean
  locks?: ReadonlyMap<string, { label: string; title: string }>
  renderDetails?: (node: AssignmentNode) => ReactNode
}

export function AssignmentTree({
  tree,
  selectedIds,
  onChange,
  leafIcon: LeafIcon,
  label,
  showCode,
  locks,
  renderDetails,
}: AssignmentTreeProps) {
  const [expanded, setExpanded] = useState(() => new Set<string>())
  const { checked, mixed } = useMemo(
    () => getTreeChecks(tree, selectedIds),
    [tree, selectedIds]
  )

  function toggle(node: AssignmentNode, ancestors: AssignmentNode[]) {
    const next = new Set(selectedIds)
    let full = !checked.has(node.id)
    function setBranch(item: AssignmentNode) {
      if (locks?.has(item.id)) return
      if (full) next.add(item.id)
      else next.delete(item.id)
      item.children.forEach(setBranch)
    }
    setBranch(node)
    if (full && renderDetails?.(node) && !expanded.has(node.id)) toggleExpand(node.id)

    // Only update the affected path. Other groups and hidden IDs stay intact.
    let branch = node
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const parent = ancestors[i]!
      full =
        full &&
        parent.children.every(
          (child) => child === branch || checked.has(child.id)
        )
      if (full) next.add(parent.id)
      else next.delete(parent.id)
      branch = parent
    }
    onChange(next)
  }

  function toggleExpand(id: string) {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpanded(next)
  }

  function renderNode(node: AssignmentNode, ancestors: AssignmentNode[]) {
    const details = renderDetails?.(node)
    const hasChildren = node.children.length > 0 || !!details
    const isExpanded = expanded.has(node.id)
    const lock = locks?.get(node.id)
    const isSelected = checked.has(node.id)
    const isIndeterminate = mixed.has(node.id)
    const Icon = hasChildren
      ? isExpanded
        ? FolderOpenIcon
        : FolderIcon
      : LeafIcon
    return (
      <div key={node.id}>
        <div
          className="flex items-center gap-1"
          style={{ paddingLeft: ancestors.length * 20 }}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={node.name}
            aria-expanded={hasChildren ? isExpanded : undefined}
            className={cn(
              "size-5 shrink-0 rounded p-0 text-muted-foreground hover:bg-accent/50",
              !hasChildren && "invisible"
            )}
            onClick={() => toggleExpand(node.id)}
          >
            {isExpanded ? (
              <ChevronDownIcon className="size-3.5" />
            ) : (
              <ChevronRightIcon className="size-3.5" />
            )}
          </Button>
          <label
            title={lock?.title}
            className={cn(
              "flex flex-1 cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors",
              lock && "cursor-default",
              isSelected || isIndeterminate
                ? "border-primary/40 bg-primary/5"
                : "border-border/50 bg-background hover:bg-muted/30"
            )}
          >
            <Checkbox
              disabled={!!lock}
              checked={isSelected}
              indeterminate={isIndeterminate}
              onCheckedChange={() => toggle(node, ancestors)}
              className={cn(
                "shrink-0",
                isIndeterminate &&
                  "border-primary bg-primary text-primary-foreground before:h-0.5 before:w-2.5 before:rounded-full before:bg-current dark:bg-primary [&_svg]:hidden"
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm leading-5 font-medium">
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                {node.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {showCode ? node.code : (node.description ?? node.code)}
              </p>
            </div>
            {lock && (
              <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">
                {lock.label}
              </span>
            )}
          </label>
        </div>
        {isExpanded && hasChildren && (
          <div>
            {details}
            {node.children.map((child) =>
              renderNode(child, [...ancestors, node])
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
      )}
      <div className="space-y-0.5">
        {tree.map((node) => renderNode(node, []))}
      </div>
    </div>
  )
}
