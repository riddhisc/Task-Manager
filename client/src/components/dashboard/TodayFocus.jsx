import { Link } from 'react-router-dom';
import { Check, CalendarCheck, Clock, Plus } from 'lucide-react';
import { Button, EmptyState, PriorityBadge } from '../ui/index.js';
import { dueLabel } from '../../lib/taskUtils.js';
import { cn } from '../../lib/cn.js';

const TONE = { overdue: 'font-bold text-danger', today: 'font-semibold text-primary', normal: 'font-medium text-ink', done: 'font-medium text-muted' };
const MAX = 8;

function Row({ task, tz, now, onToggle, onEdit }) {
  const done = task.status === 'done';
  const due = dueLabel(task, tz, now);
  const overdue = due?.tone === 'overdue';
  return (
    <li className={cn('flex items-start gap-3 rounded-xl border p-3 transition-colors', overdue ? 'border-danger/30 bg-danger/[0.04]' : 'border-line bg-surface hover:border-primary/50')}>
      <button
        type="button" role="checkbox" aria-checked={done}
        aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        onClick={() => onToggle(task)}
        className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200',
          done ? 'border-success bg-success text-white dark:text-slate-950' : 'border-muted/60 hover:border-success hover:bg-success/10')}
      >
        {done && <Check aria-hidden className="h-4 w-4" strokeWidth={3.5} />}
      </button>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onEdit(task)} className="block max-w-full text-left">
          <span className={cn('break-words text-sm font-semibold leading-snug hover:text-primary', done ? 'text-muted line-through' : 'text-ink')}>{task.title}</span>
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <PriorityBadge priority={task.priority} />
          {due && <span className={cn('inline-flex items-center gap-1 text-xs', TONE[due.tone])}><Clock aria-hidden className="h-3 w-3" /> {due.text}</span>}
        </div>
      </div>
    </li>
  );
}

export default function TodayFocus({ tasks, loading, tz, now, onToggle, onEdit, onAdd }) {
  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading today's tasks">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-line/60" />)}
      </div>
    );
  }
  if (!tasks.length) {
    return (
      <EmptyState
        icon={CalendarCheck} title="Nothing due today" className="!py-8"
        description="Your day is clear. Add a task or enjoy the free time."
        action={<Button size="sm" onClick={onAdd}><Plus className="h-4 w-4" /> Add a task</Button>}
      />
    );
  }
  const shown = tasks.slice(0, MAX);
  return (
    <div>
      <ul className="space-y-2.5" data-testid="focus-list">
        {shown.map((t) => <Row key={t.id} task={t} tz={tz} now={now} onToggle={onToggle} onEdit={onEdit} />)}
      </ul>
      {tasks.length > MAX && (
        <Link to="/today" className="mt-3 block text-center text-sm font-bold text-primary hover:underline">
          View all {tasks.length} in Today
        </Link>
      )}
    </div>
  );
}
