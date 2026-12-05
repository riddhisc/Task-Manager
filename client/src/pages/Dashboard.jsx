import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, CalendarClock, CheckCircle2, ListChecks, Loader, Plus, Target } from 'lucide-react';
import { Button, Card, CardHeader, EmptyState } from '../components/ui/index.js';
import { StatCard, StatCardSkeleton } from '../components/dashboard/StatCard.jsx';
import { ChartSkeleton, CompletedArea, PriorityDonut, StatusBars } from '../components/dashboard/Charts.jsx';
import ProgressRing from '../components/dashboard/ProgressRing.jsx';
import TodayFocus from '../components/dashboard/TodayFocus.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTasks } from '../context/TaskContext.jsx';
import { api } from '../lib/api.js';
import { useNow } from '../lib/hooks.js';
import { eveningToday } from '../lib/quickAdd.js';
import { todaySections } from '../lib/taskUtils.js';
import { formatLongDate, greetingFor, weekdayOfKey } from '../lib/time.js';

export default function Dashboard() {
  const { user } = useAuth();
  const { tasks, loading: tasksLoading, tz, setStatus, openEdit, openCreate } = useTasks();
  const now = useNow(60000);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(''); }
    try { setStats(await api.get('/stats')); setError(''); }
    catch (e) { if (!silent) setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  // Keep the numbers in step with what the user does: any change to the task list re-reads /stats.
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return undefined; }
    if (tasksLoading) return undefined;
    const t = setTimeout(() => loadStats(true), 400);
    return () => clearTimeout(t);
  }, [tasks, tasksLoading, loadStats]);

  const sections = useMemo(() => todaySections(tasks, tz, now), [tasks, tz, now]);
  const focus = useMemo(() => sections.flatMap((s) => s.tasks), [sections]);
  const todayTasks = sections.find((s) => s.key === 'today')?.tasks || [];
  const todayDone = todayTasks.filter((t) => t.status === 'done').length;

  const onToggle = useCallback((t) => setStatus(t, t.status === 'done' ? 'todo' : 'done'), [setStatus]);
  const onAdd = useCallback(() => openCreate({ due_at: eveningToday(tz) }), [openCreate, tz]);

  const firstName = (user?.name || '').trim().split(/\s+/)[0];

  const priorityData = stats ? [
    { key: 'high', name: 'High', value: stats.by_priority.high },
    { key: 'medium', name: 'Medium', value: stats.by_priority.medium },
    { key: 'low', name: 'Low', value: stats.by_priority.low },
  ] : [];
  const statusData = stats ? [
    { key: 'todo', name: 'To Do', value: stats.todo },
    { key: 'in_progress', name: 'In Progress', value: stats.in_progress },
    { key: 'done', name: 'Done', value: stats.completed },
  ] : [];
  const dailyData = stats ? stats.completed_last_7_days.map((d, i, arr) => ({
    ...d, label: i === arr.length - 1 ? 'Today' : weekdayOfKey(d.date),
  })) : [];
  const weekTotal = dailyData.reduce((n, d) => n + d.count, 0);

  const CARDS = stats ? [
    { to: '/tasks', label: 'Total Tasks', value: stats.total, icon: ListChecks, gradient: 'from-indigo-600 to-violet-600', hint: 'View all tasks' },
    { to: '/completed', label: 'Completed', value: stats.completed, icon: CheckCircle2, gradient: 'from-emerald-500 to-teal-600', hint: 'View completed' },
    { to: '/in-progress', label: 'In Progress', value: stats.in_progress, icon: Loader, gradient: 'from-amber-500 to-orange-600', hint: 'View in progress' },
    { to: '/tasks?view=overdue', label: 'Overdue', value: stats.overdue, icon: AlertTriangle, gradient: 'from-rose-500 to-red-600', hint: 'View overdue' },
    { to: '/today', label: 'Due Today', value: stats.due_today, icon: CalendarClock, gradient: 'from-sky-500 to-indigo-600', hint: 'View today' },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {greetingFor(tz, now)}, <span className="text-brand">{firstName}</span>
          </h1>
          <p data-testid="today-date" className="mt-1 text-sm font-medium text-muted">{formatLongDate(now, tz)}</p>
        </div>
        <Button onClick={onAdd}><Plus className="h-4 w-4" /> New task</Button>
      </div>

      {error ? (
        <Card><EmptyState icon={AlertCircle} title="Could not load your statistics" description={error} action={<Button onClick={() => loadStats()}>Try again</Button>} /></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {loading || !stats
              ? Array.from({ length: 5 }, (_, i) => <StatCardSkeleton key={i} />)
              : CARDS.map((c) => <StatCard key={c.label} {...c} />)}
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              <Card>
                <CardHeader title="Completed per day" subtitle={stats ? `${weekTotal} task${weekTotal === 1 ? '' : 's'} completed in the last 7 days` : 'Last 7 days'} />
                {loading || !stats ? <ChartSkeleton height="h-60" /> : weekTotal === 0 ? (
                  <EmptyState icon={Target} title="No completions yet this week" description="Tick off a task and your progress will appear here." className="!py-10" />
                ) : <CompletedArea data={dailyData} />}
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader title="Tasks by priority" />
                  {loading || !stats ? <ChartSkeleton /> : stats.total === 0 ? (
                    <EmptyState icon={ListChecks} title="No tasks yet" description="Create a task to see the breakdown." className="!py-8"
                      action={<Button size="sm" onClick={() => openCreate(null)}><Plus className="h-4 w-4" /> New task</Button>} />
                  ) : <PriorityDonut data={priorityData} total={stats.total} />}
                </Card>
                <Card>
                  <CardHeader title="Tasks by status" />
                  {loading || !stats ? <ChartSkeleton /> : stats.total === 0 ? (
                    <EmptyState icon={ListChecks} title="No tasks yet" description="Statuses will show up here." className="!py-8" />
                  ) : <StatusBars data={statusData} />}
                </Card>
              </div>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader title="Today's progress" />
                {tasksLoading ? <div className="h-32 animate-pulse rounded-xl bg-line/60" aria-busy="true" /> : <ProgressRing done={todayDone} total={todayTasks.length} />}
              </Card>
              <Card>
                <CardHeader title="Today's Focus" subtitle="Due today, plus anything overdue" action={<Link to="/today" className="text-sm font-bold text-primary hover:underline">Open Today</Link>} />
                <TodayFocus tasks={focus} loading={tasksLoading} tz={tz} now={now} onToggle={onToggle} onEdit={openEdit} onAdd={onAdd} />
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
