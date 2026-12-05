import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, CalendarCheck, CalendarClock, CheckCircle2, Circle, ListChecks, Loader, X } from 'lucide-react';
import ListPage from '../components/tasks/ListPage.jsx';
import { useTasks } from '../context/TaskContext.jsx';
import { eveningToday } from '../lib/quickAdd.js';
import { isOverdue, todaySections, upcomingGroups } from '../lib/taskUtils.js';
import { useNow } from '../lib/hooks.js';
import { ALL_NAV_ITEMS } from '../lib/nav.js';

const item = (to) => ALL_NAV_ITEMS.find((i) => i.to === to);

export function TodayPage() {
  const { tasks, tz } = useTasks();
  const newDefaults = useMemo(() => ({ due_at: eveningToday(tz) }), [tz]);
  return (
    <ListPage
      item={item('/today')} tasks={tasks} groupFn={todaySections} quickAdd quickAddToday newDefaults={newDefaults}
      empty={{ icon: CalendarCheck, title: 'Nothing due today', description: 'You are all clear. Add a task for today, or enjoy the free time.', cta: 'Add a task for today' }}
    />
  );
}

export function UpcomingPage() {
  const { tasks } = useTasks();
  return (
    <ListPage
      item={item('/upcoming')} tasks={tasks} groupFn={upcomingGroups}
      empty={{ icon: CalendarClock, title: 'No upcoming tasks', description: 'Tasks with a future due date show up here, grouped by Tomorrow, This week and Later.', cta: 'Plan something' }}
    />
  );
}

export function AllTasksPage() {
  const { tasks } = useTasks();
  const now = useNow(60000);
  const [params, setParams] = useSearchParams();
  const overdueOnly = params.get('view') === 'overdue'; // linked from the dashboard's Overdue card
  const scoped = useMemo(() => (overdueOnly ? tasks.filter((t) => isOverdue(t, now)) : tasks), [tasks, overdueOnly, now]);
  const clear = () => setParams({});
  const notice = overdueOnly ? (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-sm font-semibold text-ink">
      <AlertTriangle aria-hidden className="h-5 w-5 text-danger" /> Showing overdue tasks only
      <button type="button" onClick={clear} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-primary hover:bg-primary/10"><X className="h-4 w-4" /> Show all tasks</button>
    </div>
  ) : null;
  const empty = overdueOnly
    ? { icon: CheckCircle2, title: 'No overdue tasks', description: 'Nothing is past its due date. Nicely done.', cta: 'Show all tasks', onCta: clear }
    : { icon: ListChecks, title: 'No tasks yet', description: 'Add your first task with the quick-add bar above, or use the New task button.', cta: 'Create your first task' };
  return <ListPage item={item('/tasks')} tasks={scoped} showSort showStatusFilter quickAdd notice={notice} empty={empty} />;
}

const STATUS_PAGES = {
  todo: { to: '/todo', icon: Circle, title: 'Nothing left to start', description: 'Every task is already underway or finished. Add a new one when you are ready.' },
  in_progress: { to: '/in-progress', icon: Loader, title: 'Nothing in progress', description: 'Start a task from the To Do list and it will appear here.' },
  done: { to: '/completed', icon: CheckCircle2, title: 'No completed tasks yet', description: 'Tick off a task and it will be collected here.' },
};

export function StatusPage({ status }) {
  const { tasks } = useTasks();
  const cfg = STATUS_PAGES[status];
  const scoped = useMemo(() => tasks.filter((t) => t.status === status), [tasks, status]);
  const newDefaults = useMemo(() => ({ status }), [status]);
  return (
    <ListPage
      item={item(cfg.to)} tasks={scoped} defaultSort={status === 'done' ? 'completed' : 'due'} newDefaults={newDefaults}
      empty={{ icon: cfg.icon, title: cfg.title, description: cfg.description, cta: 'New task' }}
    />
  );
}
