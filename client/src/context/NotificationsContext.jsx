import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useToast } from './ToastContext.jsx';
import { useTasks } from './TaskContext.jsx';

const NotificationsContext = createContext(null);
const POLL_MS = 30000;

export function NotificationsProvider({ children }) {
  const toast = useToast();
  const { tasks, openEdit } = useTasks();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const itemsRef = useRef([]); // always the latest list, so decisions never depend on when React runs an updater
  const version = useRef(0); // bumped on every local change; a poll that started before it is stale and ignored
  const known = useRef(null); // ids we have already seen; null until the first load (so login never toasts old items)

  const commit = useCallback((next) => { itemsRef.current = next; setItems(next); }, []);

  const refresh = useCallback(async () => {
    const v = version.current;
    try {
      const d = await api.get('/notifications');
      if (v !== version.current) return; // a local change happened while this request was in flight
      commit(d.notifications);
      setUnread(d.unread_count);
      setError('');
      if (known.current === null) {
        known.current = new Set(d.notifications.map((n) => n.id));
      } else {
        const fresh = d.notifications.filter((n) => !known.current.has(n.id));
        fresh.forEach((n) => known.current.add(n.id));
        const unreadFresh = fresh.filter((n) => !n.is_read);
        unreadFresh.slice(0, 3).forEach((n) => toast.info(n.message));
        if (unreadFresh.length > 3) toast.info(`+${unreadFresh.length - 3} more new notifications`);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [toast, commit]);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);

  const markRead = useCallback(async (id) => {
    const target = itemsRef.current.find((n) => n.id === id);
    if (!target || target.is_read) return;
    version.current++;
    commit(itemsRef.current.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    setUnread((u) => Math.max(0, u - 1));
    try { await api.patch(`/notifications/${id}/read`); } catch (e) { toast.error(e.message); }
    refresh(); // re-sync with the server either way
  }, [toast, refresh, commit]);

  const markAllRead = useCallback(async () => {
    version.current++;
    commit(itemsRef.current.map((n) => ({ ...n, is_read: 1 })));
    setUnread(0);
    try { await api.patch('/notifications/read-all'); toast.success('All notifications marked as read'); } catch (e) { toast.error(e.message); }
    refresh();
  }, [toast, refresh, commit]);

  // Clicking a notification marks it read and opens its task.
  const openNotification = useCallback((n) => {
    markRead(n.id);
    if (!n.task_id) return true;
    const task = tasks.find((t) => t.id === n.task_id);
    if (task) { openEdit(task); return true; }
    toast.info('That task is no longer available. It may have been deleted or moved to Trash.');
    return false;
  }, [markRead, tasks, openEdit, toast]);

  const value = useMemo(() => ({ items, unread, loading, error, refresh, markRead, markAllRead, openNotification }),
    [items, unread, loading, error, refresh, markRead, markAllRead, openNotification]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationsProvider');
  return ctx;
}
