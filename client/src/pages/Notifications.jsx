import { useMemo, useState } from 'react';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui/index.js';
import PageHeader from '../components/tasks/PageHeader.jsx';
import NotificationItem from '../components/notifications/NotificationItem.jsx';
import { TaskSkeletonList } from '../components/tasks/TaskSkeleton.jsx';
import { useNotifications } from '../context/NotificationsContext.jsx';
import { useTasks } from '../context/TaskContext.jsx';
import { useNow } from '../lib/hooks.js';
import { cn } from '../lib/cn.js';

const ITEM = { label: 'Notifications', icon: Bell, desc: 'Reminders and alerts about your tasks.' };

export default function Notifications() {
  const { items, unread, loading, error, refresh, markRead, markAllRead, openNotification } = useNotifications();
  const { tz } = useTasks();
  const now = useNow(30000);
  const [tab, setTab] = useState('all');
  const shown = useMemo(() => (tab === 'unread' ? items.filter((n) => !n.is_read) : items), [items, tab]);

  const tabBtn = (id, label) => (
    <button
      key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
      className={cn('rounded-lg px-4 py-2 text-sm font-bold transition-all', tab === id ? 'bg-brand text-white shadow-glow' : 'text-ink hover:bg-primary/10 hover:text-primary')}
    >
      {label}{id === 'unread' && unread > 0 ? ` (${unread})` : ''}
    </button>
  );

  let body;
  if (loading) body = <TaskSkeletonList count={4} />;
  else if (error && !items.length) {
    body = <Card><EmptyState icon={BellOff} title="Could not load notifications" description={error} action={<Button onClick={refresh}>Try again</Button>} /></Card>;
  } else if (!shown.length) {
    body = (
      <Card><EmptyState icon={tab === 'unread' ? CheckCheck : BellOff}
        title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
        description={tab === 'unread' ? 'You have read everything. Nice.' : 'Reminders and alerts about your tasks will appear here.'}
        action={tab === 'unread' && items.length ? <Button variant="secondary" onClick={() => setTab('all')}>Show all</Button> : null} /></Card>
    );
  } else {
    body = (
      <Card padded={false} className="overflow-hidden">
        <ul className="divide-y divide-line" data-testid="notification-list">
          {shown.map((n) => <NotificationItem key={n.id} n={n} now={now} tz={tz} onOpen={openNotification} onMarkRead={markRead} />)}
        </ul>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader item={ITEM} subtitle={unread ? `${unread} unread` : 'You are all caught up'}
        actions={<Button variant="secondary" onClick={markAllRead} disabled={!unread}><CheckCheck className="h-4 w-4" /> Mark all as read</Button>} />
      <div role="tablist" aria-label="Filter notifications" className="inline-flex gap-1 rounded-xl border border-line bg-surface p-1 shadow-card">
        {tabBtn('all', 'All')}{tabBtn('unread', 'Unread')}
      </div>
      {body}
    </div>
  );
}
