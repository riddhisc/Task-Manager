import db from '../db.js';
import { nextDelta } from '../utils/time.js';

// `q` is the database or an open transaction (see db.transaction), so the lookup joins the caller's transaction.
export const nextPosition = async (userId, status, q = db) =>
  (await q.prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM tasks
              WHERE user_id = ? AND status = ? AND deleted_at IS NULL`).get(userId, status)).p;

// Creates the next occurrence of a repeating task. Rolls forward past "now" so completing a long-overdue
// daily task doesn't create another overdue one. The new task starts with every "sent" marker cleared
// (reminder_sent = 0, overdue_sent = 0) so its own reminder and overdue alert will fire.
export async function spawnNext(task, user, nowMs = Date.now(), q = db) {
  if (task.repeat === 'none' || !task.due_at) return null;
  const tz = user.timezone;
  const due = new Date(task.due_at);
  let shift = 0;
  let cursor = due;
  for (let i = 0; i < 1000; i++) {
    shift += nextDelta(cursor, task.repeat, tz);
    cursor = new Date(due.getTime() + shift);
    if (cursor.getTime() > nowMs) break;
  }
  const nextDue = new Date(due.getTime() + shift).toISOString();
  const nextReminder = task.reminder_at ? new Date(new Date(task.reminder_at).getTime() + shift).toISOString() : null;
  const info = await q.prepare(`
    INSERT INTO tasks (user_id, title, description, status, priority, category, due_at,
                       reminder_at, repeat, reminder_sent, reminder_attempts, reminder_sent_at,
                       overdue_sent, overdue_attempts, position)
    VALUES (?,?,?,?,?,?,?,?,?,0,0,NULL,0,0,?)`).run(
    task.user_id, task.title, task.description, 'todo', task.priority, task.category,
    nextDue, nextReminder, task.repeat, await nextPosition(task.user_id, 'todo', q));
  return q.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
}
