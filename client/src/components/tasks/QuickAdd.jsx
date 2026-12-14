import { useMemo, useRef, useState } from 'react';
import { CalendarClock, CornerDownLeft, Repeat, Plus, SlidersHorizontal, Tag } from 'lucide-react';
import { sectionIdOfText, sectionLabel } from '../../lib/sections.js';
import { Badge, Button, PriorityBadge } from '../ui/index.js';
import { useTasks } from '../../context/TaskContext.jsx';
import { eveningToday, parseQuickAdd } from '../../lib/quickAdd.js';
import { formatShortDate, formatTime, formatWeekday } from '../../lib/time.js';
import { REPEAT_LABEL } from '../../lib/taskUtils.js';

export default function QuickAdd({ defaultDueToday = false }) {
  const { saveTask, openCreate, tz, section } = useTasks();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  const draft = useMemo(() => {
    const d = parseQuickAdd(text, tz);
    if (!d.due_at && defaultDueToday && d.title) { d.due_at = eveningToday(tz); d.timeAssumed = true; d.dueDefault = true; }
    return d;
  }, [text, tz, defaultDueToday]);

  // A #tag such as #work or #bills picks the section; otherwise the section you are viewing (Personal when viewing All).
  const sectionName = sectionLabel(draft.category ? sectionIdOfText(draft.category) : section === 'all' ? 'personal' : section);
  const tooLong = draft.title.length > 200;
  const canSubmit = !!draft.title && !tooLong && !busy;

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    const saved = await saveTask({
      title: draft.title,
      priority: draft.priority || 'medium',
      category: sectionName,
      due_at: draft.due_at,
      repeat: draft.repeat,
    });
    setBusy(false);
    if (saved) { setText(''); inputRef.current?.focus(); }
  };

  const dueText = draft.due_at
    ? (() => {
      const d = new Date(draft.due_at);
      return `${formatWeekday(d, tz)}, ${formatShortDate(d, tz)} · ${formatTime(d, tz)}`;
    })()
    : null;

  return (
    <div className="rounded-2xl border border-primary/30 bg-surface p-3 shadow-card sm:p-4">
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Plus aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setText(''); }}
            placeholder='Quick add: "Pay electricity bill tomorrow 6pm high priority"'
            aria-label="Quick add a task"
            className="h-13 min-h-[3.25rem] w-full rounded-xl border border-line bg-app pl-12 pr-4 text-base font-medium text-ink placeholder:text-muted/80 transition-all duration-200 hover:border-primary/60 focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/20"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="lg" loading={busy} disabled={!canSubmit} className="flex-1 sm:flex-none">Add task</Button>
          <Button
            type="button" variant="secondary" size="icon" className="h-12 w-12 shrink-0"
            aria-label="Add with more details" title="Add with more details"
            onClick={() => openCreate({ title: draft.title || text.trim(), priority: draft.priority, category: sectionName, due_at: draft.due_at, repeat: draft.repeat })}
          >
            <SlidersHorizontal className="h-5 w-5" />
          </Button>
        </div>
      </form>

      {text.trim() && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3" aria-live="polite">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">Understood</span>
          {draft.title ? (
            <Badge tone="neutral" className="!text-sm !font-bold">{draft.title}</Badge>
          ) : (
            <span className="text-sm font-semibold text-warning">Add a title to create this task</span>
          )}
          {dueText && (
            <Badge tone="info">
              <CalendarClock aria-hidden className="h-3.5 w-3.5" /> {dueText}
              {draft.timeAssumed && <span className="font-medium opacity-80"> (default time)</span>}
            </Badge>
          )}
          {draft.priority && <PriorityBadge priority={draft.priority} />}
          {draft.category && <Badge tone="primary"><Tag aria-hidden className="h-3 w-3" /> {sectionName}</Badge>}
          {draft.repeat !== 'none' && <Badge tone="neutral"><Repeat aria-hidden className="h-3 w-3" /> {REPEAT_LABEL[draft.repeat]}</Badge>}
          {tooLong && <span className="text-sm font-semibold text-danger">Title is too long (200 max)</span>}
          {canSubmit && (
            <span className="ml-auto hidden items-center gap-1 text-xs font-semibold text-muted sm:inline-flex">
              Press <kbd className="rounded border border-line bg-app px-1.5 py-0.5"><CornerDownLeft aria-hidden className="inline h-3 w-3" /> Enter</kbd> to add
            </span>
          )}
        </div>
      )}
    </div>
  );
}
