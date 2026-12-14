import { memo, useCallback, useRef, useState } from 'react';
import { Check, CheckCircle2, Circle, Clock, Loader, MoreVertical, Pencil, Repeat, Trash2 } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../ui/index.js';
import { completedLabel, dueLabel, REPEAT_LABEL, STATUS_LABEL } from '../../lib/taskUtils.js';
import { useClickOutside } from '../../lib/useClickOutside.js';
import { useMenuKeys } from '../../lib/useMenuKeys.js';
import { cn } from '../../lib/cn.js';
import { useCurrentSection } from '../../context/TaskContext.jsx';
import { SECTION_BY_ID, sectionOf } from '../../lib/sections.js';

const STATUS_ICON = { todo: Circle, in_progress: Loader, done: CheckCircle2 };
const TONE_CLASS = {
  overdue: 'font-bold text-danger',
  today: 'font-semibold text-primary',
  normal: 'font-medium text-ink',
  done: 'font-medium text-muted',
};

function ActionsMenu({ task, onEdit, onStatus, onDelete, onOpenChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const set = useCallback((o) => { setOpen(o); onOpenChange(o); }, [onOpenChange]);
  const close = useCallback(() => set(false), [set]);
  useClickOutside(ref, close, open);
  useMenuKeys(menuRef, open, close, triggerRef);

  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors';
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        ref={triggerRef} type="button" aria-label={`Actions for ${task.title}`} aria-haspopup="menu" aria-expanded={open}
        onClick={() => set(!open)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-primary/10 hover:text-primary"
      >
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div ref={menuRef} role="menu" aria-label={`Actions for ${task.title}`} className="absolute right-0 top-9 z-40 w-52 animate-slide-up rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <button type="button" role="menuitem" className={cn(item, 'text-ink hover:bg-primary/10 hover:text-primary')} onClick={() => { close(); onEdit(task); }}>
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <div className="my-1 h-px bg-line" />
          {['todo', 'in_progress', 'done'].filter((s) => s !== task.status).map((s) => {
            const Icon = STATUS_ICON[s];
            return (
              <button key={s} type="button" role="menuitem" className={cn(item, 'text-ink hover:bg-primary/10 hover:text-primary')}
                onClick={() => { close(); onStatus(task, s); }}>
                <Icon className="h-4 w-4" /> Mark as {STATUS_LABEL[s]}
              </button>
            );
          })}
          <div className="my-1 h-px bg-line" />
          <button type="button" role="menuitem" className={cn(item, 'text-danger hover:bg-danger/10')} onClick={() => { close(); onDelete(task); }}>
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function TaskCard({ task, tz, now, onToggle, onEdit, onStatus, onDelete, variant = 'row', hideStatus = false, handle = null, className }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const currentSection = useCurrentSection();
  const done = task.status === 'done';
  const due = dueLabel(task, tz, now);
  const overdue = due?.tone === 'overdue';
  const doneText = done ? completedLabel(task, tz, now) : null;

  return (
    <article
      className={cn(
        'group relative rounded-xl border transition-all duration-200',
        variant === 'card' ? 'p-3.5' : 'p-4',
        overdue && 'border-danger/30 bg-danger/[0.04] hover:border-danger/60',
        !overdue && !done && 'border-line bg-surface hover:border-primary/50 hover:shadow-pop',
        done && 'border-line bg-surface/70',
        overdue && "before:absolute before:inset-y-3 before:left-0 before:w-1 before:rounded-r-full before:bg-danger before:content-['']",
        menuOpen && 'z-40',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        {handle}
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
          onClick={() => onToggle(task)}
          className={cn(
            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200',
            done ? 'border-success bg-success text-white dark:text-slate-950' : 'border-muted/60 hover:border-success hover:bg-success/10',
          )}
        >
          {done && <Check className="h-4 w-4" strokeWidth={3.5} />}
        </button>

        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => onEdit(task)} className="block max-w-full text-left">
            <h3 className={cn('break-words font-semibold leading-snug transition-colors hover:text-primary', done ? 'text-muted line-through' : 'text-ink')}>
              {task.title}
            </h3>
          </button>
          {variant === 'row' && task.description && (
            <p className={cn('mt-0.5 line-clamp-1 text-sm', done ? 'text-muted/80' : 'text-muted')}>{task.description}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <PriorityBadge priority={task.priority} />
            {!hideStatus && <StatusBadge status={task.status} />}
            {currentSection === 'all' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                <span aria-hidden className={cn('h-2 w-2 rounded-full', SECTION_BY_ID[sectionOf(task)].dot)} />
                {SECTION_BY_ID[sectionOf(task)].label}
              </span>
            )}
            {task.repeat !== 'none' && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted" title={`Repeats ${REPEAT_LABEL[task.repeat]?.toLowerCase()}`}>
                <Repeat aria-hidden className="h-3.5 w-3.5" /> {REPEAT_LABEL[task.repeat]}
              </span>
            )}
            {due && (
              <span className={cn('inline-flex items-center gap-1 text-xs', TONE_CLASS[due.tone])}>
                <Clock aria-hidden className="h-3.5 w-3.5" /> {due.text}
              </span>
            )}
            {doneText && <span className="text-xs font-medium text-success">{doneText}</span>}
          </div>
        </div>

        <ActionsMenu task={task} onEdit={onEdit} onStatus={onStatus} onDelete={onDelete} onOpenChange={setMenuOpen} />
      </div>
    </article>
  );
}

export default memo(TaskCard);
