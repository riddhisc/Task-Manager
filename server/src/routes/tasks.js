import { Router } from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  HttpError, STATUSES, PRIORITIES, REPEATS, str, oneOf, parseDate, intId,
} from '../utils/validate.js';
import { dayBounds } from '../utils/time.js';
import { nextPosition, spawnNext } from '../services/recurrence.js';
import { rearmFields } from '../services/rearm.js';
import { DEMO_TASK_LIMIT, isDemo } from '../utils/demo.js';

const router = Router();
router.use(requireAuth);

const getOwned = (userId, id) =>
  db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, userId);

function getActive(userId, rawId) {
  const t = getOwned(userId, intId(rawId));
  if (!t || t.deleted_at) throw new HttpError(404, 'Task not found');
  return t;
}

// Applies a status change (completed_at, column position, recurrence).
// Must be called inside a transaction. Returns { task, next }.
function changeStatus(task, status, user) {
  if (task.status === status) return { task, next: null };
  const completedAt = status === 'done' ? new Date().toISOString() : null;
  db.prepare(`UPDATE tasks SET status = ?, completed_at = ?, position = ?, updated_at = datetime('now')
              WHERE id = ?`).run(status, completedAt, nextPosition(task.user_id, status), task.id);
  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
  const next = status === 'done' ? spawnNext(updated, user) : null;
  return { task: updated, next };
}

function checkReminder(due, reminder) {
  if (due && reminder && new Date(reminder) > new Date(due)) {
    throw new HttpError(400, 'reminder_at must be on or before due_at');
  }
}

// ---------- list ----------
router.get('/', (req, res, next) => {
  try {
    const q = req.query;
    const view = q.view === undefined ? 'all' : oneOf(q.view, ['today', 'upcoming', 'overdue', 'all', 'trash'], 'view');
    const where = ['user_id = ?'];
    const args = [req.user.id];

    where.push(view === 'trash' ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL');
    const { start, end } = dayBounds(req.user.timezone);
    if (view === 'today') { where.push('due_at >= ? AND due_at < ?'); args.push(start, end); }
    if (view === 'upcoming') { where.push('due_at >= ?'); args.push(end); }
    if (view === 'overdue') {
      where.push("due_at < ? AND status != 'done'"); args.push(new Date().toISOString());
    }
    if (q.status !== undefined) { where.push('status = ?'); args.push(oneOf(q.status, STATUSES, 'status')); }
    if (q.priority !== undefined) { where.push('priority = ?'); args.push(oneOf(q.priority, PRIORITIES, 'priority')); }
    if (q.category !== undefined) {
      where.push('category = ? COLLATE NOCASE'); args.push(str(q.category, 'category', { max: 50 }));
    }
    if (q.search) {
      const s = `%${str(String(q.search), 'search', { max: 100 }).replace(/[%_]/g, (c) => '\\' + c)}%`;
      where.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')"); args.push(s, s);
    }
    if (q.dueFrom) { where.push('due_at >= ?'); args.push(parseDate(String(q.dueFrom), 'dueFrom')); }
    if (q.dueTo) { where.push('due_at <= ?'); args.push(parseDate(String(q.dueTo), 'dueTo')); }

    const order = view === 'trash'
      ? 'deleted_at DESC'
      : "position ASC, due_at IS NULL, due_at ASC, id ASC";
    const tasks = db.prepare(`SELECT * FROM tasks WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...args);
    res.json({ tasks, count: tasks.length });
  } catch (e) { next(e); }
});

// ---------- create ----------
router.post('/', (req, res, next) => {
  try {
    if (isDemo() && db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND deleted_at IS NULL').get(req.user.id).n >= DEMO_TASK_LIMIT) {
      throw new HttpError(403, `The demo is limited to ${DEMO_TASK_LIMIT} tasks. Delete some to add more.`);
    }
    const b = req.body || {};
    const title = str(b.title, 'title', { required: true, max: 200 });
    const description = str(b.description, 'description', { max: 2000 });
    const status = b.status === undefined ? 'todo' : oneOf(b.status, STATUSES, 'status');
    const priority = b.priority === undefined ? 'medium' : oneOf(b.priority, PRIORITIES, 'priority');
    const category = str(b.category, 'category', { max: 50 }) || null;
    const due_at = parseDate(b.due_at, 'due_at');
    const reminder_at = parseDate(b.reminder_at, 'reminder_at');
    const repeat = b.repeat === undefined ? 'none' : oneOf(b.repeat, REPEATS, 'repeat');
    if (repeat !== 'none' && !due_at) throw new HttpError(400, 'due_at is required for repeating tasks');
    checkReminder(due_at, reminder_at);

    const info = db.prepare(`
      INSERT INTO tasks (user_id, title, description, status, priority, category, due_at,
                         reminder_at, repeat, position, completed_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      req.user.id, title, description, status, priority, category, due_at, reminder_at, repeat,
      nextPosition(req.user.id, status), status === 'done' ? new Date().toISOString() : null);
    res.status(201).json({ task: db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid) });
  } catch (e) { next(e); }
});

// ---------- update ----------
router.put('/:id', (req, res, next) => {
  try {
    const task = getActive(req.user.id, req.params.id);
    const b = req.body || {};
    const f = {};
    if (b.title !== undefined) f.title = str(b.title, 'title', { required: true, max: 200 });
    if (b.description !== undefined) f.description = str(b.description, 'description', { max: 2000 });
    if (b.priority !== undefined) f.priority = oneOf(b.priority, PRIORITIES, 'priority');
    if (b.category !== undefined) f.category = str(b.category, 'category', { max: 50 }) || null;
    if (b.due_at !== undefined) f.due_at = parseDate(b.due_at, 'due_at');
    if (b.reminder_at !== undefined) f.reminder_at = parseDate(b.reminder_at, 'reminder_at');
    if (b.repeat !== undefined) f.repeat = oneOf(b.repeat, REPEATS, 'repeat');
    const status = b.status === undefined ? undefined : oneOf(b.status, STATUSES, 'status');
    if (!Object.keys(f).length && status === undefined) throw new HttpError(400, 'No valid fields to update');

    const merged = { ...task, ...f };
    if (merged.repeat !== 'none' && !merged.due_at) throw new HttpError(400, 'due_at is required for repeating tasks');
    checkReminder(merged.due_at, merged.reminder_at);
    Object.assign(f, rearmFields(task, f)); // new reminder time -> can fire again; new due time -> overdue alert can fire again

    let result;
    db.transaction(() => {
      const cols = Object.keys(f);
      if (cols.length) {
        db.prepare(`UPDATE tasks SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`)
          .run(...cols.map((c) => f[c]), task.id);
      }
      const fresh = db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id);
      result = status !== undefined ? changeStatus(fresh, status, req.user) : { task: fresh, next: null };
    })();
    res.json({ task: result.task, next_task: result.next });
  } catch (e) { next(e); }
});

// ---------- status ----------
router.patch('/:id/status', (req, res, next) => {
  try {
    const task = getActive(req.user.id, req.params.id);
    const status = oneOf((req.body || {}).status, STATUSES, 'status');
    let result;
    db.transaction(() => { result = changeStatus(task, status, req.user); })();
    res.json({ task: result.task, next_task: result.next });
  } catch (e) { next(e); }
});

// ---------- reorder (Kanban) ----------
router.patch('/:id/reorder', (req, res, next) => {
  try {
    const task = getActive(req.user.id, req.params.id);
    const b = req.body || {};
    if (!Number.isInteger(b.position) || b.position < 0) {
      throw new HttpError(400, 'position must be a non-negative integer');
    }
    const status = b.status === undefined ? task.status : oneOf(b.status, STATUSES, 'status');
    let result = { task, next: null };
    db.transaction(() => {
      if (status !== task.status) result = changeStatus(task, status, req.user);
      const column = db.prepare(`SELECT id FROM tasks WHERE user_id = ? AND status = ? AND deleted_at IS NULL
                                 AND id != ? ORDER BY position ASC, id ASC`)
        .all(req.user.id, status, task.id).map((r) => r.id);
      // a freshly spawned recurrence may sit in the 'todo' column; that's fine
      column.splice(Math.min(b.position, column.length), 0, task.id);
      const upd = db.prepare('UPDATE tasks SET position = ?, updated_at = datetime(\'now\') WHERE id = ?');
      column.forEach((id, i) => upd.run(i, id));
    })();
    res.json({ task: db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id), next_task: result.next });
  } catch (e) { next(e); }
});

// ---------- trash ----------
router.delete('/:id/permanent', (req, res, next) => {
  try {
    const task = getOwned(req.user.id, intId(req.params.id));
    if (!task) throw new HttpError(404, 'Task not found');
    if (!task.deleted_at) throw new HttpError(409, 'Task must be in Trash before it can be permanently deleted');
    db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
    res.json({ message: 'Task permanently deleted', id: task.id });
  } catch (e) { next(e); }
});

router.post('/:id/restore', (req, res, next) => {
  try {
    const task = getOwned(req.user.id, intId(req.params.id));
    if (!task) throw new HttpError(404, 'Task not found');
    if (!task.deleted_at) throw new HttpError(409, 'Task is not in Trash');
    db.prepare("UPDATE tasks SET deleted_at = NULL, position = ?, updated_at = datetime('now') WHERE id = ?")
      .run(nextPosition(req.user.id, task.status), task.id);
    res.json({ task: db.prepare('SELECT * FROM tasks WHERE id = ?').get(task.id) });
  } catch (e) { next(e); }
});

router.delete('/:id', (req, res, next) => {
  try {
    const task = getActive(req.user.id, req.params.id);
    db.prepare("UPDATE tasks SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(task.id);
    res.json({ message: 'Task moved to Trash', id: task.id });
  } catch (e) { next(e); }
});

export default router;
