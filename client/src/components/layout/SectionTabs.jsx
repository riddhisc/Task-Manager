import { ListChecks } from 'lucide-react';
import { useTasks } from '../../context/TaskContext.jsx';
import { SECTIONS } from '../../lib/sections.js';
import { cn } from '../../lib/cn.js';

const TABS = [{ id: 'all', label: 'All', icon: ListChecks }, ...SECTIONS];

// One switch for the whole app: pick Work, Finance or Personal and every page (dashboard, today, board, lists)
// shows only that section. The number is how many tasks are still open in it.
export default function SectionTabs() {
  const { section, setSection, sectionCounts } = useTasks();
  return (
    <div
      role="tablist" aria-label="Task sections"
      className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-card"
    >
      {TABS.map(({ id, label, icon: Icon, dot }) => {
        const active = section === id;
        return (
          <button
            key={id} type="button" role="tab" aria-selected={active} onClick={() => setSection(id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors',
              active ? 'bg-ink text-app' : 'text-muted hover:bg-surface-2 hover:text-ink',
            )}
          >
            {dot ? <span aria-hidden className={cn('h-2 w-2 rounded-full', dot)} /> : <Icon aria-hidden className="h-4 w-4" />}
            {label}
            <span className={cn('text-xs font-medium tabular-nums', active ? 'opacity-70' : 'text-muted')}>{sectionCounts[id]}</span>
          </button>
        );
      })}
    </div>
  );
}
