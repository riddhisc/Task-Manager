import bcrypt from 'bcrypt';
import db from './db.js';
import { dayBounds } from './utils/time.js';

const TZ = 'Asia/Kolkata';
export const DEMO = { name: 'Demo User', email: 'demo@taskme.com', password: 'demo1234' };

/** Creates (or resets) the demo user with ~12 realistic tasks: some overdue, some due today, some upcoming. */
export async function seedDemo({ log = console } = {}) {
  const { start } = dayBounds(TZ);
  const dayStart = new Date(start).getTime();
  const at = (dayOffset, hour, min = 0) => new Date(dayStart + dayOffset * 86400000 + (hour * 60 + min) * 60000).toISOString();

  const existing = await db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO.email);
  if (existing) {
    // delete the children explicitly instead of relying on ON DELETE CASCADE (foreign keys may be off on some hosts)
    await db.prepare('DELETE FROM notifications WHERE user_id = ?').run(existing.id);
    await db.prepare('DELETE FROM tasks WHERE user_id = ?').run(existing.id);
    await db.prepare('DELETE FROM users WHERE id = ?').run(existing.id);
  }

  const hash = await bcrypt.hash(DEMO.password, 10);
  const uid = Number((await db.prepare(`INSERT INTO users (name, email, password_hash, timezone, daily_summary_enabled)
                                 VALUES (?,?,?,?,1)`).run(DEMO.name, DEMO.email, hash, TZ)).lastInsertRowid);

  // [title, description, status, priority, category, due, reminder, repeat, completed_at, deleted]
  const tasks = [
    ['Pay electricity bill', 'Due on the utility portal. Late fee after the deadline.', 'todo', 'high', 'Finance', at(-1, 18), at(-1, 12), 'none'],
    ['Submit expense report', 'Attach receipts from the Pune trip.', 'in_progress', 'medium', 'Work', at(-2, 17), at(-2, 10), 'none'],
    ['Renew car insurance', 'Compare two quotes before renewing.', 'todo', 'high', 'Finance', at(-3, 12), null, 'none'],
    ['Prepare for team standup', 'List blockers and yesterday\'s progress.', 'in_progress', 'medium', 'Work', at(0, 10), at(0, 9, 45), 'weekdays'],
    ['Gym workout', 'Leg day. 45 minutes.', 'todo', 'low', 'Health', at(0, 18, 30), at(0, 17, 45), 'daily'],
    ['Call mom', 'Ask about the weekend plan.', 'todo', 'medium', 'Personal', at(0, 20), null, 'none'],
    ['Prepare quarterly presentation', 'Slides for the Q4 review: revenue, churn, roadmap.', 'in_progress', 'high', 'Work', at(2, 15), at(2, 9), 'none'],
    ['Book dentist appointment', 'Routine checkup and cleaning.', 'todo', 'low', 'Health', at(4, 11), null, 'none'],
    ['Weekly grocery shopping', 'Vegetables, milk, eggs, fruit.', 'todo', 'medium', 'Personal', at(5, 10), at(5, 9), 'weekly'],
    ['Read one chapter of Atomic Habits', null, 'done', 'low', 'Personal', at(-2, 21), null, 'none', at(-2, 20, 30)],
    ['Send invoice to client', 'Invoice #1042 for the November work.', 'done', 'high', 'Work', at(0, 9), null, 'none', at(0, 8, 15)],
    ['Cancel old streaming subscription', null, 'todo', 'low', 'Finance', at(3, 12), null, 'none', null, true],
  ];

  const nowIso = new Date().toISOString();
  const ins = db.prepare(`INSERT INTO tasks (user_id, title, description, status, priority, category, due_at,
    reminder_at, repeat, position, completed_at, deleted_at, reminder_sent, overdue_sent) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const pos = { todo: 0, in_progress: 0, done: 0 };
  for (const [title, desc, status, priority, category, due, rem, repeat, completed, deleted] of tasks) {
    // Reminders / overdue dates already in the past are marked as handled: the notifications below stand in for them,
    // so the scheduler does not fire a burst of duplicates the moment the demo starts.
    const remPast = rem && rem <= nowIso ? 1 : 0;
    const overduePast = status !== 'done' && due <= nowIso ? 1 : 0;
    await ins.run(uid, title, desc, status, priority, category, due, rem, repeat, pos[status]++,
      completed || null, deleted ? nowIso : null, remPast, overduePast);
  }

  const overdue = await db.prepare("SELECT id, title FROM tasks WHERE user_id = ? AND title IN ('Pay electricity bill','Submit expense report')").all(uid);
  for (const t of overdue) {
    await db.prepare('INSERT INTO notifications (user_id, task_id, message) VALUES (?,?,?)')
      .run(uid, t.id, `Reminder: "${t.title}" is overdue.`);
  }
  await db.prepare('INSERT INTO notifications (user_id, message, is_read) VALUES (?,?,1)')
    .run(uid, 'Welcome to TaskMe! Your demo workspace is ready.');

  log.log(`Seeded demo user ${DEMO.email} / ${DEMO.password} with ${tasks.length} tasks.`);
  return { userId: uid, tasks: tasks.length };
}

/** For demo servers whose disk is wiped on every restart: create the demo data only if it is not there. */
export async function seedDemoIfMissing(opts) {
  if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(DEMO.email)) return null;
  return seedDemo(opts);
}
