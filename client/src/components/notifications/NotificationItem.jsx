import { memo } from 'react';
import { Check } from 'lucide-react';
import { timeAgo } from '../../lib/relativeTime.js';
import { parseDbDate } from '../../lib/taskUtils.js';
import { cn } from '../../lib/cn.js';

function NotificationItem({ n, now, tz, onOpen, onMarkRead }) {
  const unread = !n.is_read;
  const when = parseDbDate(n.created_at);
  return (
    <li className={cn('flex items-start gap-3 px-4 py-3 transition-colors', unread ? 'bg-primary/5' : '', 'hover:bg-primary/10')}>
      <span aria-hidden className={cn('mt-2 h-2.5 w-2.5 shrink-0 rounded-full', unread ? 'bg-primary' : 'bg-transparent')} />
      <button type="button" onClick={() => onOpen(n)} className="min-w-0 flex-1 text-left">
        <span className={cn('block break-words text-sm leading-snug', unread ? 'font-bold text-ink' : 'font-medium text-muted')}>{n.message}</span>
        <time dateTime={when?.toISOString()} className="mt-0.5 block text-xs font-medium text-muted">{when ? timeAgo(when, now, tz) : ''}</time>
      </button>
      {unread && (
        <button
          type="button" onClick={() => onMarkRead(n.id)} aria-label={`Mark as read: ${n.message}`} title="Mark as read"
          className="mt-0.5 flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
        >
          <Check aria-hidden className="h-3.5 w-3.5" /> Mark as read
        </button>
      )}
    </li>
  );
}
export default memo(NotificationItem);
