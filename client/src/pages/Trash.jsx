import { useEffect, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { RotateCcw, SearchX, Trash2, Clock } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui/index.js';
import PageHeader from '../components/tasks/PageHeader.jsx';
import { TaskSkeletonList } from '../components/tasks/TaskSkeleton.jsx';
import { PriorityBadge, StatusBadge } from '../components/ui/index.js';
import { useTasks } from '../context/TaskContext.jsx';
import { useDebounced } from '../lib/hooks.js';
import { filterTasks, parseDbDate } from '../lib/taskUtils.js';
import { dayDiff, dayKey, formatShortDate, formatTime } from '../lib/time.js';
import { ALL_NAV_ITEMS } from '../lib/nav.js';

const ITEM = ALL_NAV_ITEMS.find((i) => i.to === '/trash');

function deletedText(task, tz) {
  const d = parseDbDate(task.deleted_at);
  if (!d || isNaN(d)) return null;
  const diff = dayDiff(dayKey(d, tz), dayKey(new Date(), tz));
  const day = diff === 0 ? 'Today' : diff === -1 ? 'Yesterday' : formatShortDate(d, tz);
  return `Deleted ${day} ${formatTime(d, tz)}`;
}

export default function Trash() {
  const { search } = useOutletContext();
  const q = useDebounced(search, 250);
  const { trash, trashLoading, loadTrash, restoreTask, deletePermanently, emptyTrash, tz } = useTasks();

  useEffect(() => { loadTrash(); }, [loadTrash]);

  const shown = useMemo(() => filterTasks(trash, { search: q }, tz), [trash, q, tz]);

  let body;
  if (trashLoading) body = <TaskSkeletonList count={3} />;
  else if (!trash.length) {
    body = (
      <Card><EmptyState icon={Trash2} title="Trash is empty" description="Deleted tasks wait here until you restore them or delete them for good."
        action={<Link to="/tasks"><Button variant="secondary">Back to All Tasks</Button></Link>} /></Card>
    );
  } else if (!shown.length) {
    body = <Card><EmptyState icon={SearchX} title="No matching tasks" description={`Nothing in Trash matches “${q.trim()}”.`} /></Card>;
  } else {
    body = (
      <div className="space-y-3">
        {shown.map((t) => (
          <article key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 transition-all hover:border-primary/50 hover:shadow-pop">
            <div className="min-w-0 flex-1">
              <h3 className="break-words font-semibold text-ink">{t.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <PriorityBadge priority={t.priority} />
                <StatusBadge status={t.status} />
                {deletedText(t, tz) && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted"><Clock aria-hidden className="h-3.5 w-3.5" /> {deletedText(t, tz)}</span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => restoreTask(t)}><RotateCcw className="h-4 w-4" /> Restore</Button>
              <Button variant="danger" size="sm" onClick={() => deletePermanently(t)}><Trash2 className="h-4 w-4" /> Delete permanently</Button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        item={ITEM}
        subtitle={trash.length ? `${ITEM.desc} · ${trash.length} task${trash.length === 1 ? '' : 's'}` : ITEM.desc}
        actions={<Button variant="danger" onClick={emptyTrash} disabled={!trash.length || trashLoading}><Trash2 className="h-4 w-4" /> Empty trash</Button>}
      />
      {body}
    </div>
  );
}
