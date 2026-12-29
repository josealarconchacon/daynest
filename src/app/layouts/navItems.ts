import {
  Activity,
  CalendarClock,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  LayoutDashboard,
  ListTodo,
  Sun,
  Tags,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  /** Path relative to /w/:workspaceId ('' = dashboard). */
  to: string;
  icon: LucideIcon;
  /** Hidden in a workspace shared with you. */
  ownerOnly?: boolean;
}

/** Desktop sidebar order */
export const sidebarNav: NavItem[] = [
  { label: 'Dashboard', to: '', icon: LayoutDashboard },
  { label: 'Today', to: 'today', icon: Sun },
  { label: 'Upcoming', to: 'upcoming', icon: CalendarClock },
  { label: 'Overdue', to: 'overdue', icon: CircleAlert },
  { label: 'Completed', to: 'completed', icon: CircleCheck },
  { label: 'All tasks', to: 'all', icon: ListTodo },
  { label: 'Calendar', to: 'calendar', icon: CalendarDays },
  { label: 'Activity', to: 'activity', icon: Activity, ownerOnly: true },
  { label: 'Manage categories', to: 'categories', icon: Tags },
];

/** Mobile bottom tabs: Home, Tasks, Categories. */
export const mobileTabs: (NavItem & { matches: string[] })[] = [
  {
    label: 'Home',
    to: '',
    icon: LayoutDashboard,
    matches: ['', 'calendar', 'activity', 'settings'],
  },
  {
    label: 'Tasks',
    to: 'today',
    icon: ListTodo,
    matches: ['today', 'upcoming', 'overdue', 'completed', 'all'],
  },
  { label: 'Categories', to: 'categories', icon: Tags, matches: ['categories', 'c'] },
];
