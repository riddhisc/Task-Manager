import { dayKey, dayDiff, formatTime, formatShortDate, formatWeekday, isoWeekday } from './time.js';

export const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];
export const PRIORITY_OPTIONS = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];
export const REPEAT_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday (Mon–Fri)' },
  { value: 'weekly', label: 'Every week' },
];
export const REMINDER_PRESETS = [
  { id: 'at', label: 'At due time', minutes: 0 },
  { id: '30m', label: '30 min before', minutes: 30 },
  { id: '1h', label: '1 hour before', minutes: 60 },
  { id: '1d', label: '1 day before', minutes: 1440 },
];
export const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.value, s.label]));
export const REPEAT_LABEL = { daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly' };
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

export const isOverdue = (task, now = new Date()) =>
  task.status !== 'done' && !!task.due_at && new Date(task.due_at) < now;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Friendly due text + a tone for styling. Returns null if the task has no due date. */
export function dueLabel(task, tz, now = new Date()) {
  if (!task.due_at) return null;
  const due = new Date(task.due_at);
  const time = formatTime(due, tz);

  if (isOverdue(task, now)) {
    const ms = now - due;
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return { text: `Overdue by ${plural(Math.max(1, mins), 'min')}`, tone: 'overdue' };
    const hours = Math.floor(mins / 60);
    if (hours < 24) return { text: `Overdue by ${plural(hours, 'hour')}`, tone: 'overdue' };
    return { text: `Overdue by ${plural(Math.floor(hours / 24), 'day')}`, tone: 'overdue' };
  }

  const diff = dayDiff(dayKey(due, tz), dayKey(now, tz));
  let text;
  if (diff === 0) text = `Today ${time}`;
  else if (diff === 1) text = `Tomorrow ${time}`;
  else if (diff === -1) text = `Yesterday ${time}`;
  else if (diff >= 2 && diff <= 6) text = `${formatWeekday(due, tz)} ${time}`;
  else {
    const sameYear = dayKey(due, tz).slice(0, 4) === dayKey(now, tz).slice(0, 4);
    text = `${formatShortDate(due, tz, !sameYear)} ${time}`;
  }
  const tone = task.status === 'done' ? 'done' : diff === 0 ? 'today' : 'normal';
  return { text, tone };
}

/** Short "Done Today 5:00 PM"-style text for completed tasks. */
export function completedLabel(task, tz, now = new Date()) {
  if (!task.completed_at) return null;
  const d = new Date(task.completed_at);
  const diff = dayDiff(dayKey(d, tz), dayKey(now, tz));
  const day = diff === 0 ? 'Today' : diff === -1 ? 'Yesterday' : formatShortDate(d, tz);
  return `Done ${day} ${formatTime(d, tz)}`;
}

export function categoriesOf(tasks) {
  const seen = new Map();
  for (const t of tasks) {
    const c = (t.category || '').trim();
    if (c && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** filters: { search, status, priority, category, from, to }  (from/to are 'YYYY-MM-DD' in tz, applied to due date) */
export function filterTasks(tasks, filters, tz) {
  const q = (filters.search || '').trim().toLowerCase();
  return tasks.filter((t) => {
    if (q && !(`${t.title} ${t.description || ''}`.toLowerCase().includes(q))) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.category && (t.category || '').toLowerCase() !== filters.category.toLowerCase()) return false;
    if (filters.from || filters.to) {
      if (!t.due_at) return false;
      const k = dayKey(new Date(t.due_at), tz);
      if (filters.from && k < filters.from) return false;
      if (filters.to && k > filters.to) return false;
    }
    return true;
  });
}

const byDue = (a, b) => {
  if (!a.due_at && !b.due_at) return a.id - b.id;
  if (!a.due_at) return 1;
  if (!b.due_at) return -1;
  return new Date(a.due_at) - new Date(b.due_at) || a.id - b.id;
};

export const SORT_OPTIONS = [
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'created', label: 'Recently created' },
];

export function sortTasks(tasks, mode = 'due') {
  const list = [...tasks];
  if (mode === 'priority') {
    return list.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b));
  }
  if (mode === 'created') {
    return list.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id));
  }
  if (mode === 'completed') {
    return list.sort((a, b) => new Date(b.completed_at || 0) - new Date(a.completed_at || 0) || b.id - a.id);
  }
  return list.sort(byDue);
}

/** Today page: overdue from earlier days, then everything due today. */
export function todaySections(tasks, tz, now = new Date()) {
  const today = dayKey(now, tz);
  const overdue = []; const dueToday = [];
  for (const t of tasks) {
    if (!t.due_at) continue;
    const diff = dayDiff(dayKey(new Date(t.due_at), tz), today);
    if (diff < 0 && t.status !== 'done') overdue.push(t);
    else if (diff === 0) dueToday.push(t);
  }
  // within "due today", finished tasks sink to the bottom
  const open = dueToday.filter((t) => t.status !== 'done').sort(byDue);
  const done = dueToday.filter((t) => t.status === 'done').sort(byDue);
  return [
    { key: 'overdue', label: 'Overdue', tone: 'danger', tasks: overdue.sort(byDue) },
    { key: 'today', label: 'Due today', tone: 'primary', tasks: [...open, ...done] },
  ].filter((s) => s.tasks.length);
}

/** Upcoming page: open tasks due after today, grouped Tomorrow / This week / Later. */
export function upcomingGroups(tasks, tz, now = new Date()) {
  const today = dayKey(now, tz);
  const daysLeftInWeek = 7 - isoWeekday(now, tz); // Mon=1..Sun=7; Sunday -> 0
  const g = { tomorrow: [], week: [], later: [] };
  for (const t of tasks) {
    if (!t.due_at || t.status === 'done') continue;
    const diff = dayDiff(dayKey(new Date(t.due_at), tz), today);
    if (diff < 1) continue;
    if (diff === 1) g.tomorrow.push(t);
    else if (diff <= daysLeftInWeek) g.week.push(t);
    else g.later.push(t);
  }
  return [
    { key: 'tomorrow', label: 'Tomorrow', tone: 'primary', tasks: g.tomorrow.sort(byDue) },
    { key: 'week', label: 'This week', tone: 'info', tasks: g.week.sort(byDue) },
    { key: 'later', label: 'Later', tone: 'muted', tasks: g.later.sort(byDue) },
  ].filter((s) => s.tasks.length);
}

export const byPosition = (a, b) => a.position - b.position || a.id - b.id;

export function kanbanColumns(tasks) {
  const cols = { todo: [], in_progress: [], done: [] };
  for (const t of [...tasks].sort(byPosition)) cols[t.status]?.push(t);
  return cols;
}

/**
 * Optimistic version of what the server does when a task moves: put it at `index` in the `status` column
 * (use Infinity for "end"), renumber that column, compact the column it left, set/clear completed_at.
 */
export function applyMove(tasks, id, status, index) {
  const moving = tasks.find((t) => t.id === id);
  if (!moving) return tasks;
  const updated = {
    ...moving,
    status,
    completed_at: status === 'done' ? (moving.status === 'done' ? moving.completed_at : new Date().toISOString()) : null,
  };
  const column = tasks.filter((t) => t.status === status && t.id !== id).sort(byPosition);
  column.splice(Math.max(0, Math.min(index, column.length)), 0, updated);
  const pos = new Map(column.map((t, i) => [t.id, i]));
  if (moving.status !== status) {
    tasks.filter((t) => t.status === moving.status && t.id !== id).sort(byPosition).forEach((t, i) => pos.set(t.id, i));
  }
  return tasks.map((t) => (t.id === id ? { ...updated, position: pos.get(id) } : pos.has(t.id) ? { ...t, position: pos.get(t.id) } : t));
}

/** SQLite's datetime('now') gives 'YYYY-MM-DD HH:MM:SS' in UTC with no zone; ISO strings pass through. */
export function parseDbDate(value) {
  if (!value) return null;
  const s = String(value);
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s : s.replace(' ', 'T') + 'Z');
}
