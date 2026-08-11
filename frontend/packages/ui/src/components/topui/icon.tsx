// Lucide does not publish declarations for its tree-shakeable per-icon modules.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../../types/lucide-icon-modules.d.ts" />

import type { LucideIcon as LucideIconComponent, LucideProps } from "lucide-react"
import type { ReactNode } from "react"
import { createElement } from "react"
import Activity from "lucide-react/dist/esm/icons/activity.js"
import BarChart2 from "lucide-react/dist/esm/icons/bar-chart-2.js"
import Bell from "lucide-react/dist/esm/icons/bell.js"
import BookA from "lucide-react/dist/esm/icons/book-a.js"
import BookMarked from "lucide-react/dist/esm/icons/book-marked.js"
import BriefcaseBusiness from "lucide-react/dist/esm/icons/briefcase-business.js"
import Building2 from "lucide-react/dist/esm/icons/building-2.js"
import CalendarClock from "lucide-react/dist/esm/icons/calendar-clock.js"
import ClipboardCheck from "lucide-react/dist/esm/icons/clipboard-check.js"
import ClipboardClock from "lucide-react/dist/esm/icons/clipboard-clock.js"
import ClipboardList from "lucide-react/dist/esm/icons/clipboard-list.js"
import Database from "lucide-react/dist/esm/icons/database.js"
import FileCheck from "lucide-react/dist/esm/icons/file-check.js"
import FileClock from "lucide-react/dist/esm/icons/file-clock.js"
import FilePenLine from "lucide-react/dist/esm/icons/file-pen-line.js"
import FingerprintPattern from "lucide-react/dist/esm/icons/fingerprint-pattern.js"
import FolderUp from "lucide-react/dist/esm/icons/folder-up.js"
import Folders from "lucide-react/dist/esm/icons/folders.js"
import House from "lucide-react/dist/esm/icons/house.js"
import Key from "lucide-react/dist/esm/icons/key.js"
import KeyRound from "lucide-react/dist/esm/icons/key-round.js"
import LayoutGrid from "lucide-react/dist/esm/icons/layout-grid.js"
import Settings from "lucide-react/dist/esm/icons/settings.js"
import ShieldAlert from "lucide-react/dist/esm/icons/shield-alert.js"
import ShieldCheck from "lucide-react/dist/esm/icons/shield-check.js"
import SquareActivity from "lucide-react/dist/esm/icons/square-activity.js"
import SquareMenu from "lucide-react/dist/esm/icons/square-menu.js"
import Store from "lucide-react/dist/esm/icons/store.js"
import UserKey from "lucide-react/dist/esm/icons/user-key.js"
import UserLock from "lucide-react/dist/esm/icons/user-lock.js"
import Users from "lucide-react/dist/esm/icons/users.js"
import Waypoints from "lucide-react/dist/esm/icons/waypoints.js"

const iconRegistry = {
  Activity,
  BarChart2,
  Bell,
  BookA,
  BookMarked,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardClock,
  ClipboardList,
  Database,
  FileCheck,
  FileClock,
  FilePenLine,
  FingerprintPattern,
  FolderUp,
  Folders,
  House,
  Key,
  KeyRound,
  LayoutGrid,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SquareActivity,
  SquareMenu,
  Store,
  UserKey,
  UserLock,
  Users,
  Waypoints,
} satisfies Record<string, LucideIconComponent>

export type IconName = keyof typeof iconRegistry

export function getIcon(name?: string | null): LucideIconComponent | undefined {
  if (!name || !(name in iconRegistry)) return undefined
  return iconRegistry[name as IconName]
}

export function Icon({
  name,
  fallback = null,
  ...props
}: { name?: string | null; fallback?: ReactNode } & LucideProps) {
  const IconComponent = getIcon(name)
  if (!IconComponent) return <>{fallback}</>
  return createElement(IconComponent, props)
}
