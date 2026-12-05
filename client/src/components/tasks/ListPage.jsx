import { useCallback, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, Plus, SearchX } from 'lucide-react';
import { Button, Card, EmptyState, Select } from '../ui/index.js';
import PageHeader from './PageHeader.jsx';
import QuickAdd from './QuickAdd.jsx';
import FilterBar, { EMPTY_FILTERS } from './FilterBar.jsx';
import TaskCard from './TaskCard.jsx';
import { TaskSkeletonList } from './TaskSkeleton.jsx';
import { useTasks } from '../../context/TaskContext.jsx';
import { useDebounced, useNow } from '../../lib/hooks.js';
import { filterTasks, SORT_OPTIONS, sortTasks } from '../../lib/taskUtils.js';
import { cn } from '../../lib/cn.js';

const TONE = { danger: 'text-danger', primary: 'text-primary', info: 'text-info', muted: 'text-muted' };

// Shared shell for Today, Upcoming, All Tasks, To Do, In Progress and Completed.
export default function ListPage({
  item, tasks, groupFn, showSort = false, defaultSort = 'due', showStatusFilter = false,
  quickAdd = false, quickAddToday = false, newDefaults = null, empty, notice = null,
}) {
  const { search } = useOutletContext();
  const q = useDebounced(search, 250);
  const now = useNow();
  const { loading, error, reload, tz, categories, openCreate, openEdit, setStatus, trashTask } = useTasks();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState(defaultSort);

  const filtered = useMemo(() => filterTasks(tasks, { ...filters, search: q }, tz), [tasks, filters, q, tz]);
  const sections = useMemo(
    () => (groupFn ? groupFn(filtered, tz, now) : [{ key: 'all', label: null, tasks: sortTasks(filtered, sort) }]),
    [groupFn, filtered, tz, now, sort],
  );
  const baseHasAny = useMemo(() => (groupFn ? groupFn(tasks, tz, now).length > 0 : tasks.length > 0), [groupFn, tasks, tz, now]);
  const shown = sections.reduce((n, s) => n + s.tasks.length, 0);
  const narrowed = Object.values(filters).some(Boolean) || !!q.trim();

  const onToggle = useCallback((t) => setStatus(t, t.status === 'done' ? 'todo' : 'done'), [setStatus]);
  const onNew = useCallback(() => openCreate(newDefaults), [openCreate, newDefaults]);

  const sortControl = showSort ? (
    <Select aria-label="Sort tasks" className="min-w-[10rem]" value={sort} onChange={(e) => setSort(e.target.value)}
      options={SORT_OPTIONS.map((o) => ({ value: o.value, label: `Sort: ${o.label}` }))} />
  ) : null;

  let body;
  if (loading) body = <TaskSkeletonList />;
  else if (error) {
    body = (
      <Card><EmptyState icon={AlertCircle} title="Could not load your tasks" description={error}
        action={<Button onClick={() => reload()}>Try again</Button>} /></Card>
    );
  } else if (!baseHasAny) {
    const Icon = empty.icon;
    body = (
      <Card><EmptyState icon={Icon} title={empty.title} description={empty.description}
        action={<Button onClick={empty.onCta || onNew}><Plus className="h-4 w-4" /> {empty.cta || 'New task'}</Button>} /></Card>
    );
  } else if (!shown) {
    body = (
      <Card><EmptyState icon={SearchX} title="No matching tasks"
        description={q.trim() ? `Nothing matches “${q.trim()}” with the current filters.` : 'No tasks match the current filters.'}
        action={<Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>} /></Card>
    );
  } else {
    body = (
      <div className="space-y-8">
        {sections.map((s) => (
          <section key={s.key} aria-label={s.label || 'Tasks'}>
            {s.label && (
              <h2 className={cn('mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider', TONE[s.tone] || 'text-muted')}>
                {s.label}
                <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs font-bold text-ink">{s.tasks.length}</span>
              </h2>
            )}
            <div className="space-y-3">
              {s.tasks.map((t) => (
                <TaskCard key={t.id} task={t} tz={tz} now={now} onToggle={onToggle} onEdit={openEdit} onStatus={setStatus} onDelete={trashTask} />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader item={item} onNew={onNew}
        subtitle={!loading && !error && baseHasAny ? `${item.desc} · ${shown} task${shown === 1 ? '' : 's'}${narrowed ? ' shown' : ''}` : item.desc} />
      {notice}
      {quickAdd && <QuickAdd defaultDueToday={quickAddToday} />}
      {!loading && !error && baseHasAny && (
        <FilterBar filters={filters} onChange={setFilters} categories={categories} showStatus={showStatusFilter} extra={sortControl} />
      )}
      {body}
    </div>
  );
}
