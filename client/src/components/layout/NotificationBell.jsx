import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import NotificationItem from '../notifications/NotificationItem.jsx';
import { useNotifications } from '../../context/NotificationsContext.jsx';
import { useTasks } from '../../context/TaskContext.jsx';
import { useNow } from '../../lib/hooks.js';
import { useClickOutside } from '../../lib/useClickOutside.js';

export default function NotificationBell() {
  const { items, unread, loading, error, markRead, markAllRead, openNotification } = useNotifications();
  const { tz } = useTasks();
  const now = useNow(30000);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  const onOpen = (n) => { setOpen(false); openNotification(n); };

  return (
    <div ref={ref} className="relative">
      <button
        type="button" onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={open} aria-haspopup="dialog"
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:text-primary"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span data-testid="unread-badge" className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold leading-none text-white ring-2 ring-surface dark:text-slate-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 top-12 z-50 w-[22rem] max-w-[calc(100vw-2rem)] animate-slide-up overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="text-base font-extrabold text-ink">Notifications</h2>
            <button
              type="button" onClick={markAllRead} disabled={!unread}
              className="text-sm font-semibold text-primary transition-colors hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
            >
              Mark all as read
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading notifications">
                {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-line" />)}
              </div>
            ) : error && !items.length ? (
              <p className="p-6 text-center text-sm font-medium text-danger">Could not load notifications.</p>
            ) : items.length === 0 ? (
              <div className="p-8 text-center">
                <BellOff aria-hidden className="mx-auto mb-2 h-8 w-8 text-muted" />
                <p className="text-sm font-bold text-ink">You are all caught up</p>
                <p className="mt-1 text-sm text-muted">Reminders and alerts will show up here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {items.slice(0, 8).map((n) => (
                  <NotificationItem key={n.id} n={n} now={now} tz={tz} onOpen={onOpen} onMarkRead={markRead} />
                ))}
              </ul>
            )}
          </div>
          <Link to="/notifications" onClick={close} className="block border-t border-line px-4 py-3 text-center text-sm font-bold text-primary transition-colors hover:bg-primary/10">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
