import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { useConfirm } from './ConfirmContext.jsx';
import { applyMove, byPosition, dueLabel, STATUS_LABEL } from '../lib/taskUtils.js';
import { SECTION_IDS, sectionOf } from '../lib/sections.js';
import TaskForm from '../components/tasks/TaskForm.jsx';

const TaskContext = createContext(null);
// The current section on its own, so task cards re-render only when the section changes (not on every task update).
const SectionContext = createContext('all');
export const useCurrentSection = () => useContext(SectionContext);

const SECTION_KEY = 'taskme.section';
const readSavedSection = () => {
  try { const v = localStorage.getItem(SECTION_KEY); return v === 'all' || SECTION_IDS.includes(v) ? v : 'all'; } catch { return 'all'; }
};

// One in-memory copy of the user's tasks. Every page derives its view from it, so a change made anywhere
// (checkbox, drag, edit form) shows up everywhere instantly. The server stays the source of truth: after
// risky operations we quietly re-fetch to pick up anything it computed (positions, repeating tasks).
export function TaskProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const tz = user?.timezone || 'Asia/Kolkata';

  const [allTasks, setTasks] = useState([]);
  const [section, setSectionState] = useState(readSavedSection);
  const allRef = useRef(allTasks);
  allRef.current = allTasks;
  const setSection = useCallback((id) => {
    setSectionState(id);
    try { localStorage.setItem(SECTION_KEY, id); } catch { /* private mode: the choice just is not remembered */ }
  }, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [trash, setTrash] = useState([]);
  const [trashLoading, setTrashLoading] = useState(true);
  const trashLoaded = useRef(false);
  const [form, setForm] = useState({ open: false, task: null, defaults: null, key: 0 });
  const [saving, setSaving] = useState(false);
  const reqId = useRef(0);

  const reload = useCallback(async ({ silent = false } = {}) => {
    const id = ++reqId.current;
    if (!silent) { setLoading(true); setError(''); }
    try {
      const d = await api.get('/tasks?view=all');
      if (id === reqId.current) { setTasks(d.tasks); setError(''); }
    } catch (e) {
      if (id === reqId.current && !silent) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  const loadTrash = useCallback(async () => {
    setTrashLoading(true);
    try {
      const d = await api.get('/tasks?view=trash');
      setTrash(d.tasks);
      trashLoaded.current = true;
    } catch (e) {
      toast.error(e.message);
    } finally {
      setTrashLoading(false);
    }
  }, [toast]);

  useEffect(() => { reload(); }, [reload]);

  const addNext = (next) => { if (next) setTasks((ts) => (ts.some((t) => t.id === next.id) ? ts : [...ts, next])); };
  const nextToast = (next) => next && toast.info(`Next one scheduled: ${dueLabel(next, tz)?.text || 'new task added'}`);

  // ----- create / edit -----
  const saveTask = useCallback(async (values, id) => {
    setSaving(true);
    try {
      if (id) {
        const d = await api.put(`/tasks/${id}`, values);
        setTasks((ts) => ts.map((t) => (t.id === id ? d.task : t)));
        addNext(d.next_task);
        toast.success('Task updated');
        nextToast(d.next_task);
        if (d.next_task || values.status) reload({ silent: true });
        return d.task;
      }
      const d = await api.post('/tasks', values);
      setTasks((ts) => [...ts, d.task]);
      toast.success('Task created');
      return d.task;
    } catch (e) {
      toast.error(e.message);
      return null;
    } finally {
      setSaving(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, reload, tz]);

  // ----- status (checkbox, menu) : optimistic -----
  const setStatus = useCallback(async (task, status) => {
    if (task.status === status) return;
    setTasks((ts) => applyMove(ts, task.id, status, Infinity));
    try {
      const d = await api.patch(`/tasks/${task.id}/status`, { status });
      setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, ...d.task } : t)));
      addNext(d.next_task);
      if (d.next_task) nextToast(d.next_task);
      else toast.success(status === 'done' ? 'Marked as done' : `Moved to ${STATUS_LABEL[status]}`);
    } catch (e) {
      toast.error(e.message);
      reload({ silent: true }); // roll back to what the server has
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, reload, tz]);

  // ----- Kanban drop : optimistic -----
  const moveTask = useCallback(async (task, status, visibleIndex) => {
    // The board shows one section at a time, so the drop position counts only the visible cards. Translate it to a
    // position among all of the column's tasks (the server numbers the whole column).
    let index = visibleIndex;
    if (section !== 'all') {
      const col = allRef.current.filter((t) => t.status === status && t.id !== task.id).sort(byPosition);
      const anchor = col.filter((t) => sectionOf(t) === section)[visibleIndex];
      index = anchor ? col.indexOf(anchor) : col.length;
    }
    setTasks((ts) => applyMove(ts, task.id, status, index));
    try {
      const d = await api.patch(`/tasks/${task.id}/reorder`, { position: index, status });
      if (d.next_task) nextToast(d.next_task);
      reload({ silent: true }); // pick up server-side numbering and any repeating-task copy
    } catch (e) {
      toast.error(e.message);
      reload({ silent: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, reload, tz, section]);

  // ----- trash -----
  const trashTask = useCallback(async (task) => {
    const ok = await confirm({
      title: 'Move to Trash?',
      message: `"${task.title}" will be moved to Trash. You can restore it from there.`,
      confirmLabel: 'Move to Trash',
    });
    if (!ok) return false;
    setTasks((ts) => ts.filter((t) => t.id !== task.id));
    try {
      await api.delete(`/tasks/${task.id}`);
      if (trashLoaded.current) setTrash((tr) => [{ ...task, deleted_at: new Date().toISOString() }, ...tr]);
      toast.success('Moved to Trash');
      return true;
    } catch (e) {
      toast.error(e.message);
      reload({ silent: true });
      return false;
    }
  }, [confirm, toast, reload]);

  const restoreTask = useCallback(async (task) => {
    try {
      const d = await api.post(`/tasks/${task.id}/restore`);
      setTrash((tr) => tr.filter((t) => t.id !== task.id));
      setTasks((ts) => [...ts.filter((t) => t.id !== task.id), d.task]);
      toast.success('Task restored');
    } catch (e) {
      toast.error(e.message);
      loadTrash();
    }
  }, [toast, loadTrash]);

  const deletePermanently = useCallback(async (task) => {
    const ok = await confirm({
      title: 'Delete permanently?',
      message: `"${task.title}" will be deleted forever. This cannot be undone.`,
      confirmLabel: 'Delete forever',
    });
    if (!ok) return false;
    try {
      await api.delete(`/tasks/${task.id}/permanent`);
      setTrash((tr) => tr.filter((t) => t.id !== task.id));
      toast.success('Task deleted permanently');
      return true;
    } catch (e) {
      toast.error(e.message);
      loadTrash();
      return false;
    }
  }, [confirm, toast, loadTrash]);

  const emptyTrash = useCallback(async () => {
    const items = trash;
    if (!items.length) return;
    const ok = await confirm({
      title: 'Empty Trash?',
      message: `${items.length} task${items.length === 1 ? '' : 's'} will be deleted forever. This cannot be undone.`,
      confirmLabel: 'Empty Trash',
    });
    if (!ok) return;
    const results = await Promise.allSettled(items.map((t) => api.delete(`/tasks/${t.id}/permanent`)));
    const gone = new Set(items.filter((_, i) => results[i].status === 'fulfilled').map((t) => t.id));
    setTrash((tr) => tr.filter((t) => !gone.has(t.id)));
    const failed = items.length - gone.size;
    if (failed) toast.error(`${failed} task${failed === 1 ? '' : 's'} could not be deleted`);
    else toast.success('Trash emptied');
  }, [trash, confirm, toast]);

  // ----- form -----
  const openCreate = useCallback((defaults = null) => setForm((f) => ({ open: true, task: null, defaults, key: f.key + 1 })), []);
  const openEdit = useCallback((task) => setForm((f) => ({ open: true, task, defaults: null, key: f.key + 1 })), []);
  const closeForm = useCallback(() => setForm((f) => ({ ...f, open: false })), []);

  const onSave = useCallback(async (values) => {
    const saved = await saveTask(values, form.task?.id);
    if (saved) closeForm();
  }, [saveTask, form.task, closeForm]);

  // Every page reads `tasks`, so choosing a section narrows all of them at once. `allTasks` is the full list.
  const tasks = useMemo(() => (section === 'all' ? allTasks : allTasks.filter((t) => sectionOf(t) === section)), [allTasks, section]);
  const sectionCounts = useMemo(() => {
    const c = { all: 0, work: 0, finance: 0, personal: 0 };
    for (const t of allTasks) if (t.status !== 'done') { c.all++; c[sectionOf(t)]++; }
    return c;
  }, [allTasks]);

  const value = useMemo(() => ({
    tasks, allTasks, section, setSection, sectionCounts, loading, error, reload, trash, trashLoading, loadTrash, tz,
    saveTask, setStatus, moveTask, trashTask, restoreTask, deletePermanently, emptyTrash,
    openCreate, openEdit,
  }), [tasks, allTasks, section, setSection, sectionCounts, loading, error, reload, trash, trashLoading, loadTrash, tz,
    saveTask, setStatus, moveTask, trashTask, restoreTask, deletePermanently, emptyTrash, openCreate, openEdit]);

  return (
    <TaskContext.Provider value={value}>
     <SectionContext.Provider value={section}>
      {children}
      <TaskForm
        key={form.key}
        open={form.open}
        task={form.task}
        defaults={form.defaults}
        defaultSection={section === 'all' ? 'personal' : section}
        tz={tz}
        saving={saving}
        onSave={onSave}
        onClose={closeForm}
      />
     </SectionContext.Provider>
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTasks must be used inside TaskProvider');
  return ctx;
}
