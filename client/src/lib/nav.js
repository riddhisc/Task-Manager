import {
  LayoutDashboard, CalendarCheck, CalendarClock, ListChecks, Columns3,
  Circle, Loader, CheckCircle2, Trash2, Settings,
} from 'lucide-react';

export const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, desc: 'Your productivity at a glance.' },
      { to: '/today', label: 'Today', icon: CalendarCheck, desc: 'Everything due today.' },
      { to: '/upcoming', label: 'Upcoming', icon: CalendarClock, desc: 'What is coming up next.' },
    ],
  },
  {
    label: 'Tasks',
    items: [
      { to: '/tasks', label: 'All Tasks', icon: ListChecks, desc: 'Every task in one list.' },
      { to: '/kanban', label: 'Kanban Board', icon: Columns3, desc: 'Drag tasks between columns.' },
      { to: '/todo', label: 'To Do', icon: Circle, desc: 'Tasks you have not started.' },
      { to: '/in-progress', label: 'In Progress', icon: Loader, desc: 'Tasks you are working on.' },
      { to: '/completed', label: 'Completed', icon: CheckCircle2, desc: 'Finished tasks.' },
      { to: '/trash', label: 'Trash', icon: Trash2, desc: 'Deleted tasks you can restore.' },
    ],
  },
];

export const SETTINGS_ITEM = { to: '/settings', label: 'Settings', icon: Settings, desc: 'Profile, theme and reminders.' };

export const ALL_NAV_ITEMS = [...NAV_SECTIONS.flatMap((s) => s.items), SETTINGS_ITEM];
