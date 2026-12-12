import type { LucideIcon as LucideIconComponent, LucideProps } from "lucide-react"
import type { ReactNode } from "react"
import { createElement } from "react"
import Activity from "lucide-react/icons/activity"
import BarChart2 from "lucide-react/icons/bar-chart-2"
import Bell from "lucide-react/icons/bell"
import BookA from "lucide-react/icons/book-a"
import BookMarked from "lucide-react/icons/book-marked"
import BriefcaseBusiness from "lucide-react/icons/briefcase-business"
import Building2 from "lucide-react/icons/building-2"
import CalendarClock from "lucide-react/icons/calendar-clock"
import ClipboardCheck from "lucide-react/icons/clipboard-check"
import ClipboardClock from "lucide-react/icons/clipboard-clock"
import ClipboardList from "lucide-react/icons/clipboard-list"
import Database from "lucide-react/icons/database"
import FileCheck from "lucide-react/icons/file-check"
import FileClock from "lucide-react/icons/file-clock"
import FilePenLine from "lucide-react/icons/file-pen-line"
import FingerprintPattern from "lucide-react/icons/fingerprint-pattern"
import FolderUp from "lucide-react/icons/folder-up"
import Folders from "lucide-react/icons/folders"
import House from "lucide-react/icons/house"
import Key from "lucide-react/icons/key"
import KeyRound from "lucide-react/icons/key-round"
import LayoutGrid from "lucide-react/icons/layout-grid"
import Settings from "lucide-react/icons/settings"
import ShieldAlert from "lucide-react/icons/shield-alert"
import ShieldCheck from "lucide-react/icons/shield-check"
import SquareActivity from "lucide-react/icons/square-activity"
import SquareMenu from "lucide-react/icons/square-menu"
import Store from "lucide-react/icons/store"
import UserKey from "lucide-react/icons/user-key"
import UserLock from "lucide-react/icons/user-lock"
import Users from "lucide-react/icons/users"
import Waypoints from "lucide-react/icons/waypoints"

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
