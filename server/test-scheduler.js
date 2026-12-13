// Tests the REAL scheduler / email / recurrence code against a real SQLite file, with a fake mail sender.
// Run:  npm run test:scheduler      (no SMTP account needed; nothing is actually emailed)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DB_FILE = path.join(os.tmpdir(), `taskme-sched-${process.pid}-${Date.now()}.db`);
Object.assign(process.env, {
  DB_FILE, JWT_SECRET: 'test-secret-for-scheduler-tests', CLIENT_URL: 'https://app.taskme.test/',
  SMTP_HOST: '', SMTP_PORT: '', SMTP_USER: '', SMTP_PASS: '', EMAIL_FROM: '', DISABLE_SCHEDULER: '',
});

let pass = 0; let fail = 0;
const ok = (name, cond, detail = '') => { cond ? pass++ : fail++; console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${detail}`}`); };
let onSection = () => {};
const section = async (t) => { console.log(`\n=== ${t}`); await onSection(); };
const quiet = () => { const lines = { log: [], warn: [], error: [] }; return { lines, log: (m) => lines.log.push(String(m)), warn: (m) => lines.warn.push(String(m)), error: (m) => lines.error.push(String(m)) }; };
const sender = ({ failTimes = 0 } = {}) => { const sent = []; let calls = 0; const fn = async (msg) => { calls++; if (calls <= failTimes) throw new Error('SMTP down'); sent.push(msg); return { sent: true }; }; fn.sent = sent; fn.calls = () => calls; return fn; };

// ---------- 0. migrate an OLD (Step 1) database ----------
const { DatabaseSync } = await import('node:sqlite');
const old = new DatabaseSync(DB_FILE);
old.exec(`
CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata', email_reminders_enabled INTEGER NOT NULL DEFAULT 1, daily_summary_enabled INTEGER NOT NULL DEFAULT 0,
  daily_summary_time TEXT NOT NULL DEFAULT '08:00', theme TEXT NOT NULL DEFAULT 'light', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT,
  status TEXT NOT NULL DEFAULT 'todo', priority TEXT NOT NULL DEFAULT 'medium', category TEXT, due_at TEXT, reminder_at TEXT, repeat TEXT NOT NULL DEFAULT 'none',
  reminder_sent INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0, completed_at TEXT, deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL, message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
INSERT INTO users (name,email,password_hash) VALUES ('Old User','old@x.com','hash');
INSERT INTO tasks (user_id,title,reminder_sent) VALUES (1,'Pre-existing task',1);
`);
old.close();

const { default: db } = await import('./src/db.js');
const { runCycle, runReminderCycle, runOverdueCycle, runSummaryCycle, startScheduler, MAX_ATTEMPTS } = await import('./src/services/scheduler.js');
const email = await import('./src/services/email.js');
const tpl = await import('./src/services/emailTemplates.js');
const { spawnNext } = await import('./src/services/recurrence.js');
const { rearmFields } = await import('./src/services/rearm.js');
const sec = await import('./src/utils/security.js');

await section('Migration: an old database gains the new columns and keeps its data');
const cols = async (t) => (await db.prepare(`PRAGMA table_info(${t})`).all()).map((c) => c.name);
const taskCols = await cols('tasks'); const userCols = await cols('users');
ok('tasks gets reminder_sent_at / reminder_attempts / overdue_sent / overdue_attempts', ['reminder_sent_at', 'reminder_attempts', 'overdue_sent', 'overdue_attempts'].every((c) => taskCols.includes(c)));
ok('users gets last_summary_date / summary_attempts / summary_attempt_day', ['last_summary_date', 'summary_attempts', 'summary_attempt_day'].every((c) => userCols.includes(c)));
const oldRow = await db.prepare('SELECT title, reminder_sent, overdue_sent FROM tasks WHERE id = 1').get();
ok('existing rows survive with sensible defaults', oldRow.title === 'Pre-existing task' && oldRow.reminder_sent === 1 && oldRow.overdue_sent === 0);

// ---------- helpers ----------
const NOW = new Date('2026-12-04T10:00:00Z'); // 15:30 in Asia/Kolkata (Friday)
const at = (min, base = NOW) => new Date(base.getTime() + min * 60000).toISOString();
let seq = 0;
const addUser = async (o = {}) => {
  const u = { name: 'Riddhi Kumar', timezone: 'Asia/Kolkata', rem: 1, sum: 0, time: '08:00', ...o };
  const email_ = u.email || `user${++seq}@test.com`;
  return Number((await db.prepare('INSERT INTO users (name,email,password_hash,timezone,email_reminders_enabled,daily_summary_enabled,daily_summary_time) VALUES (?,?,?,?,?,?,?)')
    .run(u.name, email_, 'x', u.timezone, u.rem, u.sum, u.time)).lastInsertRowid);
};
const addTask = async (uid, o = {}) => {
  const t = { title: 'Task', description: null, status: 'todo', priority: 'medium', category: null, due_at: null, reminder_at: null, repeat: 'none', deleted_at: null, ...o };
  return Number((await db.prepare('INSERT INTO tasks (user_id,title,description,status,priority,category,due_at,reminder_at,repeat,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(uid, t.title, t.description, t.status, t.priority, t.category, t.due_at, t.reminder_at, t.repeat, t.deleted_at)).lastInsertRowid);
};
const task = (id) => db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
const user = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
const notifs = (uid) => db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id').all(uid);

// Every scheduler pass looks at ALL users, so each test group starts from a clean slate.
const reset = async () => { await db.exec('DELETE FROM notifications; DELETE FROM tasks; DELETE FROM users WHERE id > 1;'); };
onSection = reset;

// ---------- 1. reminders ----------
await section('Reminder email + in-app notification');
{
  await reset();
  const uid = await addUser({ email: 'riddhi@test.com' });
  const id = await addTask(uid, { title: 'Pay electricity bill', description: 'Portal login needed', priority: 'high', category: 'Finance', due_at: at(30), reminder_at: at(-1) });
  const send = sender(); const log = quiet();
  const r = await runCycle({ now: NOW, send, log });
  ok('one reminder sent', r.reminders.sent === 1 && send.sent.length === 1, JSON.stringify(r));
  const m = send.sent[0];
  ok('addressed to the user, subject "Time to complete: <title>"', m.to === 'riddhi@test.com' && m.subject === 'Time to complete: Pay electricity bill', `${m.to} | ${m.subject}`);
  ok('html shows title, description, priority and due time in the user\'s timezone', ['Pay electricity bill', 'Portal login needed', 'High priority', '4:00 PM', 'Finance'].every((s) => m.html.includes(s)), m.html.slice(0, 80));
  ok('button links to the app (CLIENT_URL, no double slash)', m.html.includes('href="https://app.taskme.test/today"') && !m.html.includes('test//today'));
  ok('branded indigo/violet header, responsive meta + media query', m.html.includes('#4f46e5') && m.html.includes('#7c3aed') && m.html.includes('linear-gradient') && m.html.includes('name="viewport"') && m.html.includes('@media'));
  ok('plain-text alternative included', m.text.includes('Pay electricity bill') && m.text.includes('https://app.taskme.test/today'));
  const n = (await notifs(uid));
  ok('in-app notification created and linked to the task', n.length === 1 && n[0].task_id === id && n[0].message.includes('Pay electricity bill') && n[0].is_read === 0, JSON.stringify(n));
  ok('reminder_sent = 1 and timestamp stored', (await task(id)).reminder_sent === 1 && !!(await task(id)).reminder_sent_at);
  await runCycle({ now: at(1), send, log });
  await runCycle({ now: at(60), send, log }); // by now the task is also overdue, which is a different email
  const reminders = send.sent.filter((m) => m.subject.startsWith('Time to complete'));
  ok('the reminder is never sent twice across later cycles', reminders.length === 1 && (await notifs(uid)).filter((n) => n.message.startsWith('Reminder')).length === 1);
  // "restart": nothing is held in memory, the flag lives in the database
  const send2 = sender();
  await runCycle({ now: at(5), send: send2, log });
  ok('a fresh run after a restart does not resend', send2.sent.length === 0);
}
{
  await reset();
  const uid = await addUser();
  const id = await addTask(uid, { title: 'Race', reminder_at: at(-1), due_at: at(60) });
  const send = sender(); const log = quiet();
  await Promise.all([runReminderCycle({ now: NOW, send, log }), runReminderCycle({ now: NOW, send, log })]);
  ok('two overlapping runs still send exactly one email (claim-first)', send.sent.length === 1 && (await notifs(uid)).length === 1, `${send.sent.length}/${(await notifs(uid)).length}`);
  ok('reminder exactly at "now" is included (<=)', (await task(id)).reminder_sent === 1);
}

await section('Reminder is skipped when it should be');
{
  await reset();
  const uid = await addUser();
  const future = await addTask(uid, { title: 'future', reminder_at: at(5), due_at: at(60) });
  const done = await addTask(uid, { title: 'done', status: 'done', reminder_at: at(-5), due_at: at(60) });
  const trashed = await addTask(uid, { title: 'trashed', reminder_at: at(-5), due_at: at(60), deleted_at: at(-1) });
  const stale = await addTask(uid, { title: 'stale', reminder_at: at(-8 * 1440), due_at: at(60) });
  const none = await addTask(uid, { title: 'no reminder', due_at: at(60) });
  const send = sender();
  await runReminderCycle({ now: NOW, send, log: quiet() });
  ok('future / done / deleted / week-old / no-reminder tasks send nothing', send.sent.length === 0, send.sent.map((s) => s.subject).join());
  ok('...and their flags stay untouched', (await Promise.all([future, done, trashed, stale, none].map(task))).every((t) => t.reminder_sent === 0));
  await runReminderCycle({ now: at(6), send, log: quiet() });
  ok('the future reminder fires once its time arrives', send.sent.length === 1 && send.sent[0].subject === 'Time to complete: future');
}

await section('Email reminders turned off, and SMTP not configured');
{
  await reset();
  const uid = await addUser({ rem: 0 });
  const id = await addTask(uid, { title: 'No email please', reminder_at: at(-1), due_at: at(60) });
  const send = sender();
  await runReminderCycle({ now: NOW, send, log: quiet() });
  ok('user with email reminders off: no email', send.sent.length === 0);
  ok('...but the in-app notification is still created and the reminder is consumed', (await notifs(uid)).length === 1 && (await task(id)).reminder_sent === 1);
}
{
  await reset();
  const uid = await addUser({ email: 'dry@test.com' });
  const id = await addTask(uid, { title: 'Dry run task', priority: 'low', reminder_at: at(-1), due_at: at(60) });
  const log = quiet();
  const realSend = (msg) => email.sendEmail(msg, { log });
  await runCycle({ now: NOW, send: realSend, log });
  ok('SMTP not configured: logs the email that WOULD have been sent', log.lines.log.some((l) => l.includes('DRY RUN') && l.includes('dry@test.com') && l.includes('Time to complete: Dry run task')), log.lines.log.join(' | '));
  ok('...prints the message body too', log.lines.log.some((l) => l.includes('Dry run task') && l.includes('Priority: Low')));
  ok('...still creates the in-app notification and marks the reminder sent', (await notifs(uid)).length === 1 && (await task(id)).reminder_sent === 1);
  let threw = null;
  try { await email.sendEmail({ to: 'a@b.c', subject: 's', html: '', text: '' }, { strict: true }); } catch (e) { threw = e; }
  ok('strict mode (Settings test button) throws a helpful not-configured error', threw && threw.code === 'EMAIL_NOT_CONFIGURED' && /SMTP_HOST/.test(threw.message) && /App Password/.test(threw.message), threw && threw.message);
}

// ---------- 2. failures + retries ----------
await section('Email failures: logged, retried next cycle, max 3 attempts, never crash');
{
  await reset();
  const uid = await addUser();
  const id = await addTask(uid, { title: 'Flaky', reminder_at: at(-1), due_at: at(600) });
  const send = sender({ failTimes: 99 }); const log = quiet();
  let r = await runCycle({ now: NOW, send, log });
  ok('attempt 1 fails: no crash, claim released, no notification yet', r.reminders.retry === 1 && (await task(id)).reminder_sent === 0 && (await task(id)).reminder_attempts === 1 && (await notifs(uid)).length === 0, JSON.stringify(r));
  ok('failure is logged as a warning with the reason', log.lines.warn.some((l) => l.includes('attempt 1/3') && l.includes('SMTP down')));
  r = await runCycle({ now: at(1), send, log });
  ok('attempt 2 retried on the next cycle', (await task(id)).reminder_attempts === 2 && (await task(id)).reminder_sent === 0 && send.calls() === 2);
  r = await runCycle({ now: at(2), send, log });
  ok('attempt 3 fails: gives up, still creates the in-app notification', r.reminders.gave_up === 1 && (await task(id)).reminder_sent === 1 && (await task(id)).reminder_attempts === 3 && (await notifs(uid)).length === 1);
  ok('...and logs an error', log.lines.error.some((l) => l.includes('giving up')));
  await runCycle({ now: at(3), send, log }); await runCycle({ now: at(4), send, log });
  ok('no 4th attempt', send.calls() === 3 && MAX_ATTEMPTS === 3);
}
{
  await reset();
  const uid = await addUser();
  const id = await addTask(uid, { title: 'Recovers', reminder_at: at(-1), due_at: at(600) });
  const send = sender({ failTimes: 1 }); const log = quiet();
  await runCycle({ now: NOW, send, log });
  await runCycle({ now: at(1), send, log });
  await runCycle({ now: at(2), send, log });
  ok('transient failure: delivered on the retry, exactly one email and one notification', send.sent.length === 1 && (await notifs(uid)).length === 1 && (await task(id)).reminder_sent === 1);
  const thrower = async () => { throw 'not even an Error object'; };
  const id2 = await addTask(uid, { title: 'Weird failure', reminder_at: at(-1), due_at: at(600) });
  let threw = false; try { await runCycle({ now: NOW, send: thrower, log: quiet() }); } catch { threw = true; }
  ok('a sender that throws a non-Error does not crash the cycle', !threw && (await task(id2)).reminder_attempts === 1);
}

// ---------- 3. overdue ----------
await section('Overdue alerts');
{
  await reset();
  const uid = await addUser({ email: 'late@test.com' });
  const late = await addTask(uid, { title: 'Submit report', priority: 'high', due_at: at(-2) });
  const done = await addTask(uid, { title: 'done late', status: 'done', due_at: at(-2) });
  const trashed = await addTask(uid, { title: 'trashed late', due_at: at(-2), deleted_at: at(-1) });
  const upcoming = await addTask(uid, { title: 'not yet', due_at: at(2000) });
  const stale = await addTask(uid, { title: 'ancient', due_at: at(-9 * 1440) });
  const send = sender(); const log = quiet();
  const r = await runCycle({ now: NOW, send, log });
  ok('only the open, recently overdue task triggers an alert', r.overdue.sent === 1 && send.sent.length === 1 && send.sent[0].subject === 'Overdue: Submit report', send.sent.map((s) => s.subject).join());
  const m = send.sent[0];
  ok('overdue email says how late it is and links to the overdue list', m.html.includes('Overdue by 2 minutes') && m.html.includes('href="https://app.taskme.test/tasks?view=overdue"') && m.html.includes('#be123c'));
  ok('in-app notification "Overdue: ..." created, flag set', (await notifs(uid)).length === 1 && (await notifs(uid))[0].message.startsWith('Overdue: "Submit report"') && (await task(late)).overdue_sent === 1);
  ok('done / deleted / not-yet / week-old tasks never alerted', (await Promise.all([done, trashed, upcoming, stale].map(task))).every((t) => t.overdue_sent === 0));
  await runCycle({ now: at(1), send, log }); await runCycle({ now: at(500), send, log });
  ok('once per task: never alerted again', send.sent.length === 1);
  // postponing the due date re-arms the alert
  const newDue = at(60);
  const extra = rearmFields((await task(late)), { due_at: newDue });
  await db.prepare(`UPDATE tasks SET due_at = ?, overdue_sent = ?, overdue_attempts = ? WHERE id = ?`).run(newDue, extra.overdue_sent, extra.overdue_attempts, late);
  await runCycle({ now: at(30), send, log });
  ok('postponed task is quiet until the new due time...', send.sent.length === 1);
  await runCycle({ now: at(61), send, log });
  ok('...then alerts again when it is overdue again', send.sent.length === 2 && send.sent[1].subject === 'Overdue: Submit report');
}
{
  await reset();
  const uid = await addUser();
  const id = await addTask(uid, { title: 'At due time', due_at: NOW.toISOString(), reminder_at: NOW.toISOString() });
  const send = sender();
  await runCycle({ now: NOW, send, log: quiet() });
  ok('"At due time" reminder: only the reminder goes out at the due minute', send.sent.length === 1 && send.sent[0].subject.startsWith('Time to complete'));
  await runCycle({ now: at(5), send, log: quiet() });
  ok('...overdue alert is held back while the reminder is fresh (no back-to-back emails)', send.sent.length === 1);
  await runCycle({ now: at(11), send, log: quiet() });
  ok('...and goes out 10 minutes later if the task is still open', send.sent.length === 2 && send.sent[1].subject.startsWith('Overdue'));
}
{
  await reset();
  const uid = await addUser({ rem: 0 });
  await addTask(uid, { title: 'late, emails off', due_at: at(-3) });
  const send = sender();
  await runOverdueCycle({ now: NOW, send, log: quiet() });
  ok('overdue with email reminders off: in-app notification only', send.sent.length === 0 && (await notifs(uid)).length === 1);
}

// ---------- 4. editing + repeating ----------
await section('Editing a task re-arms the right alerts');
{
  await reset();
  const base = { reminder_at: at(10), due_at: at(60) };
  ok('changing the reminder time resets reminder_sent', JSON.stringify(rearmFields(base, { reminder_at: at(20) })) === JSON.stringify({ reminder_sent: 0, reminder_attempts: 0, reminder_sent_at: null }));
  ok('changing only the due time does NOT re-send an old reminder, but re-arms overdue', (() => { const x = rearmFields(base, { due_at: at(90) }); return !('reminder_sent' in x) && x.overdue_sent === 0; })());
  ok('saving the same values changes nothing', Object.keys(rearmFields(base, { reminder_at: base.reminder_at, due_at: base.due_at })).length === 0);
  ok('editing only the title changes nothing', Object.keys(rearmFields(base, { title: 'x' })).length === 0);
  const uid = await addUser();
  const id = await addTask(uid, { title: 'Moved reminder', reminder_at: at(-1), due_at: at(600) });
  const send = sender();
  await runCycle({ now: NOW, send, log: quiet() });
  const newRem = at(30);
  const x = rearmFields((await task(id)), { reminder_at: newRem });
  await db.prepare('UPDATE tasks SET reminder_at = ?, reminder_sent = ?, reminder_attempts = ?, reminder_sent_at = ? WHERE id = ?').run(newRem, x.reminder_sent, x.reminder_attempts, x.reminder_sent_at, id);
  await runCycle({ now: at(31), send, log: quiet() });
  ok('after editing the reminder time the new time is honoured (second email)', send.sent.length === 2 && (await notifs(uid)).length === 2);
}

await section('Repeating tasks');
{
  await reset();
  const tzUser = user;
  const uid = await addUser({ timezone: 'UTC' });
  const due = at(25);   // 10:25Z today
  const rem = at(-5);   // reminder already fired for today's occurrence
  const id = await addTask(uid, { title: 'Daily standup', repeat: 'daily', due_at: due, reminder_at: rem, priority: 'high' });
  const send = sender(); const log = quiet();
  await runCycle({ now: NOW, send, log });
  ok('today\'s occurrence got its reminder', send.sent.length === 1 && (await task(id)).reminder_sent === 1);
  await db.prepare("UPDATE tasks SET status='done', completed_at=? WHERE id=?").run(NOW.toISOString(), id);
  const next = await spawnNext((await task(id)), (await tzUser(uid)), NOW.getTime());
  ok('completing it creates the next occurrence: +1 day for both due and reminder', next && next.due_at === at(25 + 1440) && next.reminder_at === at(-5 + 1440), JSON.stringify(next));
  ok('...with reminder_sent reset to 0 (and overdue flags clear)', next.reminder_sent === 0 && next.overdue_sent === 0 && next.reminder_attempts === 0 && next.status === 'todo');
  ok('...carrying over title, priority and repeat rule', next.title === 'Daily standup' && next.priority === 'high' && next.repeat === 'daily');
  await runCycle({ now: at(100), send, log });
  ok('nothing fires for tomorrow\'s task today', send.sent.length === 1);
  await runCycle({ now: at(-5 + 1440 + 1), send, log });
  ok('tomorrow\'s reminder fires at its own time', send.sent.length === 2 && send.sent[1].subject === 'Time to complete: Daily standup' && (await task(next.id)).reminder_sent === 1);
  const old = await spawnNext({ ...(await task(id)), due_at: at(-3 * 1440), reminder_at: null }, (await tzUser(uid)), NOW.getTime());
  ok('completing a long-overdue daily task rolls the next one into the future', new Date(old.due_at) > NOW, old.due_at);
  const wk = await spawnNext({ ...(await task(id)), repeat: 'weekly', due_at: '2026-12-04T09:00:00.000Z', reminder_at: '2026-12-04T08:00:00.000Z' }, (await tzUser(uid)), Date.parse('2026-12-04T09:30:00Z'));
  ok('weekly: +7 days, reminder shifted equally', wk.due_at === '2026-12-11T09:00:00.000Z' && wk.reminder_at === '2026-12-11T08:00:00.000Z');
  const wd = await spawnNext({ ...(await task(id)), repeat: 'weekdays', due_at: '2026-12-04T09:00:00.000Z', reminder_at: null }, (await tzUser(uid)), Date.parse('2026-12-04T09:30:00Z'));
  ok('weekdays: Friday -> Monday', wd.due_at === '2026-12-07T09:00:00.000Z', wd.due_at);
}

// ---------- 5. daily summary ----------
await section('Daily summary (each user\'s own time and timezone)');
{
  await reset();
  const uid = await addUser({ name: 'Riddhi Kumar', email: 'sum@test.com', timezone: 'Asia/Kolkata', sum: 1, time: '08:00' });
  const T = new Date('2026-12-04T02:30:00Z'); // 08:00 in Kolkata
  const t = (o) => addTask(uid, o);
  await t({ title: 'Overdue LOW', priority: 'low', due_at: '2026-12-02T10:00:00Z' });
  await t({ title: 'Overdue HIGH', priority: 'high', due_at: '2026-12-03T10:00:00Z' });
  await t({ title: 'Today MEDIUM', priority: 'medium', due_at: '2026-12-04T10:00:00Z' });
  await t({ title: 'Today HIGH', priority: 'high', due_at: '2026-12-04T04:30:00Z' });
  await t({ title: 'Already done', status: 'done', priority: 'high', due_at: '2026-12-04T04:00:00Z' });
  await t({ title: 'Tomorrow thing', due_at: '2026-12-05T04:00:00Z' });
  await t({ title: 'Trashed one', due_at: '2026-12-04T04:00:00Z', deleted_at: '2026-12-03T00:00:00Z' });
  await t({ title: 'No date at all' });
  const send = sender(); const log = quiet();
  await runSummaryCycle({ now: new Date('2026-12-04T02:29:00Z'), send, log });
  ok('before the chosen time: nothing', send.sent.length === 0);
  const r = await runSummaryCycle({ now: T, send, log });
  ok('at 08:00 Kolkata time: one summary', r.sent === 1 && send.sent.length === 1, JSON.stringify(r));
  const m = send.sent[0];
  ok('subject names the day', m.subject === 'Your TaskMe summary for Friday 4 December', m.subject);
  ok('lists overdue + today tasks, nothing else', ['Overdue LOW', 'Overdue HIGH', 'Today MEDIUM', 'Today HIGH'].every((s) => m.html.includes(s)) && ['Already done', 'Tomorrow thing', 'Trashed one', 'No date at all'].every((s) => !m.html.includes(s)));
  const hi = m.html.indexOf('Overdue HIGH'); const lo = m.html.indexOf('Overdue LOW');
  ok('grouped by priority: High before Low inside Overdue', hi > 0 && lo > hi);
  const ti = (s) => m.html.indexOf(s);
  ok('sections: Overdue first, then Due today (High before Medium)', ti('Overdue <span') < ti('Due today <span') && ti('Today HIGH') < ti('Today MEDIUM'));
  ok('counts in the text: 2 due today and 2 overdue', m.html.includes('<strong>2</strong> tasks due today') && m.html.includes('>2</strong> overdue'));
  await runSummaryCycle({ now: new Date(T.getTime() + 60000), send, log }); await runSummaryCycle({ now: new Date(T.getTime() + 30 * 60000), send, log });
  ok('only once per day', send.sent.length === 1 && (await user(uid)).last_summary_date === '2026-12-04');
  await runSummaryCycle({ now: new Date(T.getTime() + 86400000), send, log });
  ok('sends again the next day (tasks still open)', send.sent.length === 2);
}
{
  await reset();
  const uid = await addUser({ email: 'late-start@test.com', timezone: 'Asia/Kolkata', sum: 1, time: '08:00' });
  await addTask(uid, { title: 'something', due_at: '2026-12-04T10:00:00Z' });
  const send = sender();
  await runSummaryCycle({ now: new Date('2026-12-04T03:31:00Z'), send, log: quiet() }); // 09:01 IST, 61 min late
  ok('server started more than an hour late: no stale "morning" summary', send.sent.length === 0);
  await runSummaryCycle({ now: new Date('2026-12-04T03:29:00Z'), send, log: quiet() }); // 08:59 IST
  ok('within the hour window it still goes out', send.sent.length === 1);
}
{
  await reset();
  const a = await addUser({ email: 'ist@test.com', timezone: 'Asia/Kolkata', sum: 1, time: '08:00' });
  const b = await addUser({ email: 'ny@test.com', timezone: 'America/New_York', sum: 1, time: '08:00' });
  const off = await addUser({ email: 'off@test.com', timezone: 'Asia/Kolkata', sum: 0, time: '08:00' });
  for (const u of [a, b, off]) await addTask(u, { title: `t${u}`, due_at: '2026-12-05T03:00:00Z' });
  await addTask(a, { title: 'ist today', due_at: '2026-12-04T10:00:00Z' }); await addTask(b, { title: 'ny today', due_at: '2026-12-04T20:00:00Z' }); await addTask(off, { title: 'off today', due_at: '2026-12-04T10:00:00Z' });
  const send = sender();
  await runSummaryCycle({ now: new Date('2026-12-04T02:30:00Z'), send, log: quiet() });
  ok('08:00 in Kolkata: only the Kolkata user is emailed', send.sent.map((s) => s.to).filter((x) => /ist|ny|off/.test(x)).join() === 'ist@test.com', send.sent.map((s) => s.to).join());
  await runSummaryCycle({ now: new Date('2026-12-04T13:00:00Z'), send, log: quiet() });
  ok('08:00 in New York (13:00 UTC): the New York user is emailed', send.sent.some((s) => s.to === 'ny@test.com'));
  ok('a user with the summary switched off is never emailed', !send.sent.some((s) => s.to === 'off@test.com'));
}
{
  await reset();
  const uid = await addUser({ email: 'empty@test.com', sum: 1, time: '08:00' });
  const send = sender(); const log = quiet();
  const r = await runSummaryCycle({ now: new Date('2026-12-04T02:30:00Z'), send, log });
  ok('no tasks today or overdue: no email', r.skipped_empty >= 1 && !send.sent.some((s) => s.to === 'empty@test.com'));
  await addTask(uid, { title: 'added after', due_at: '2026-12-04T10:00:00Z' });
  await runSummaryCycle({ now: new Date('2026-12-04T02:31:00Z'), send, log });
  ok('...and it is not re-checked the same day', !send.sent.some((s) => s.to === 'empty@test.com'));
}
{
  await reset();
  const uid = await addUser({ email: 'sumfail@test.com', sum: 1, time: '08:00' });
  await addTask(uid, { title: 'x', due_at: '2026-12-04T10:00:00Z' });
  const send = sender({ failTimes: 2 }); const log = quiet();
  const T = '2026-12-04T02:30:00Z';
  await runSummaryCycle({ now: new Date(T), send, log });
  await runSummaryCycle({ now: new Date('2026-12-04T02:31:00Z'), send, log });
  await runSummaryCycle({ now: new Date('2026-12-04T02:32:00Z'), send, log });
  ok('summary: two failures then success = exactly one email', send.sent.filter((s) => s.to === 'sumfail@test.com').length === 1 && (await user(uid)).summary_attempts === 0);
  const u2 = await addUser({ email: 'sumdead@test.com', sum: 1, time: '08:00' });
  await addTask(u2, { title: 'y', due_at: '2026-12-04T10:00:00Z' });
  const bad = sender({ failTimes: 99 });
  for (let i = 0; i < 6; i++) await runSummaryCycle({ now: new Date(Date.parse(T) + i * 60000), send: bad, log });
  ok('summary: gives up after 3 attempts', bad.calls() === 3 && (await user(u2)).summary_attempts === 3);
}

// ---------- 6. templates ----------
await section('Email templates: escaping and robustness');
{
  await reset();
  const evil = { title: '<script>alert("x")</script> & "quotes"', description: 'line1\n<img src=x onerror=alert(1)>', priority: 'high', category: '<b>cat</b>', due_at: at(30) };
  const u = { name: '<i>Mallory</i>', email: 'm@x.com', timezone: 'UTC' };
  for (const [label, fn] of [['reminder', tpl.reminderEmail], ['overdue', tpl.overdueEmail]]) {
    const m = fn({ task: evil, user: u, now: NOW, appUrl: 'https://a.test' });
    ok(`${label}: HTML-escapes title, description, category and user name`, !m.html.includes('<script>') && !m.html.includes('<img') && !m.html.includes('<b>cat') && !m.html.includes('<i>Mallory') && m.html.includes('&lt;script&gt;'));
    ok(`${label}: newline in description becomes <br>`, m.html.includes('line1<br>'));
  }
  const s = tpl.summaryEmail({ user: u, overdue: [evil], today: [evil], now: NOW, appUrl: 'https://a.test' });
  ok('summary: escapes task titles too', !s.html.includes('<script>') && s.html.includes('&lt;script&gt;'));
  const long = tpl.reminderEmail({ task: { title: 'x'.repeat(500), priority: 'low' }, user: u, now: NOW, appUrl: 'https://a.test' });
  ok('very long titles are truncated in the subject', long.subject.length < 200);
  const nl = tpl.reminderEmail({ task: { title: 'two\r\nlines', priority: 'low' }, user: u, now: NOW, appUrl: 'https://a.test' });
  ok('newlines in a title cannot break the subject header', !/[\r\n]/.test(nl.subject) && nl.subject === 'Time to complete: two lines');
  ok('task with no due date / description renders fine', tpl.reminderEmail({ task: { title: 'bare', priority: 'medium' }, user: u, now: NOW, appUrl: 'https://a.test' }).html.includes('bare'));
  const test = tpl.testEmail({ user: u, appUrl: 'https://a.test' });
  ok('test email template', test.subject === 'TaskMe test email' && test.html.includes('Email is working'));
}

// ---------- 7. email service ----------
await section('Email service');
{
  await reset();
  const cfg = { host: 'smtp.gmail.com', port: 587 };
  ok('Gmail login failure -> App Password advice', /App Password/.test(email.describeEmailError({ code: 'EAUTH' }, cfg)) && /2-Step/.test(email.describeEmailError({ responseCode: 535 }, cfg)));
  ok('non-Gmail auth failure -> check SMTP_USER / SMTP_PASS', /SMTP_USER/.test(email.describeEmailError({ code: 'EAUTH' }, { host: 'mail.example.com', port: 587 })));
  ok('connection failures -> host, port and firewall advice', /smtp\.gmail\.com:587/.test(email.describeEmailError({ code: 'ETIMEDOUT' }, cfg)) && /firewall/.test(email.describeEmailError({ code: 'ECONNECTION' }, cfg)));
  ok('unknown errors keep the original message', email.describeEmailError(new Error('boom'), cfg).includes('boom'));
  ok('isEmailConfigured follows the environment live', !email.isEmailConfigured({}) && email.isEmailConfigured({ SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' }) && !email.isEmailConfigured({ SMTP_HOST: 'h', SMTP_USER: 'u' }));
  ok('example values from .env.example count as NOT configured', !email.isEmailConfigured({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'your-email@gmail.com', SMTP_PASS: 'your-16-character-app-password' }) && !email.isEmailConfigured({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'real@gmail.com', SMTP_PASS: 'your-16-character-app-password' }) && email.isEmailConfigured({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'real@gmail.com', SMTP_PASS: 'abcdefghijklmnop' }));
  { const keep = { ...process.env }; Object.assign(process.env, { SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'your-email@gmail.com', SMTP_PASS: 'your-16-character-app-password' });
    const lp = quiet(); await email.logEmailStatus(lp);
    ok('startup says the settings still contain example values', lp.lines.warn.some((l) => /example values/.test(l)));
    Object.assign(process.env, { SMTP_HOST: keep.SMTP_HOST ?? '', SMTP_USER: keep.SMTP_USER ?? '', SMTP_PASS: keep.SMTP_PASS ?? '' }); }
  ok('port 465 = implicit TLS, 587 = STARTTLS', email.emailConfig({ SMTP_PORT: '465' }).secure === true && email.emailConfig({ SMTP_PORT: '587' }).secure === false && email.emailConfig({}).port === 587);
  ok('EMAIL_FROM falls back to SMTP_USER', email.emailConfig({ SMTP_USER: 'me@x.com' }).from === 'me@x.com');
  const l1 = quiet();
  await email.logEmailStatus(l1);
  ok('startup: clear warning when SMTP is not configured', l1.lines.warn.some((l) => l.includes('Email is NOT configured')) && l1.lines.warn.some((l) => l.includes('DRY RUN')));

  const nm = globalThis.__NODEMAILER_STUB__;
  if (nm) {
    Object.assign(process.env, { SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '587', SMTP_USER: 'me@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop', EMAIL_FROM: 'TaskMe <me@gmail.com>' });
    const res = await email.sendEmail({ to: 'you@x.com', subject: 'Hi', html: '<b>hi</b>', text: 'hi' });
    ok('configured: sends through nodemailer with Gmail STARTTLS settings', res.sent === true && nm.options.host === 'smtp.gmail.com' && nm.options.port === 587 && nm.options.secure === false && nm.options.requireTLS === true && nm.options.auth.user === 'me@gmail.com', JSON.stringify(nm.options));
    ok('configured: from / to / subject / html / text passed through', nm.mails[0].from === 'TaskMe <me@gmail.com>' && nm.mails[0].to === 'you@x.com' && nm.mails[0].subject === 'Hi' && nm.mails[0].text === 'hi');
    await email.sendEmail({ to: 'you@x.com', subject: 'Again', html: '', text: '' });
    ok('transport is reused for the same settings', nm.created === 1);
    nm.failWith = Object.assign(new Error('Invalid login'), { code: 'EAUTH', responseCode: 535 });
    let err = null; try { await email.sendEmail({ to: 'a@b.c', subject: 's', html: '', text: '' }); } catch (e) { err = e; }
    ok('configured + SMTP rejects: error surfaces so the scheduler can retry', err && err.code === 'EAUTH' && /App Password/.test(email.describeEmailError(err)));
    nm.failWith = null;
    const l2 = quiet(); await email.logEmailStatus(l2);
    ok('startup: configured -> verifies the SMTP login', l2.lines.log.some((l) => l.includes('Email enabled: smtp.gmail.com:587')) && l2.lines.log.some((l) => l.includes('verified')));
    nm.verifyFails = Object.assign(new Error('bad'), { code: 'EAUTH' });
    const l3 = quiet(); await email.logEmailStatus(l3);
    ok('startup: failed verification is logged with advice, no crash', l3.lines.error.some((l) => /App Password/.test(l)));
    nm.verifyFails = null;
    process.env.SMTP_PORT = '465'; await email.sendEmail({ to: 'a@b.c', subject: 's', html: '', text: '' });
    ok('port 465 uses implicit TLS', nm.options.secure === true && nm.options.requireTLS === false);
    Object.assign(process.env, { SMTP_HOST: '', SMTP_PORT: '', SMTP_USER: '', SMTP_PASS: '', EMAIL_FROM: '' });
  } else {
    console.log('  (skipped: configured-SMTP checks run only with the nodemailer stand-in; they would contact a real mail server)');
  }
}

// ---------- 8. scheduler wiring ----------
await section('Scheduler wiring');
{
  await reset();
  const log = quiet();
  const slow = async () => { await new Promise((r) => setTimeout(r, 120)); return { sent: true }; };
  const uid = await addUser();
  await addTask(uid, { title: 'slow one', reminder_at: new Date(Date.now() - 60000).toISOString(), due_at: new Date(Date.now() + 3600000).toISOString() });
  const first = runCycle({ send: slow, log });
  const second = await runCycle({ send: slow, log });
  await first;
  ok('overlapping ticks: the second is skipped (no double processing)', second.skipped === true && log.lines.warn.some((l) => l.includes('still running')));
  process.env.DISABLE_SCHEDULER = 'true';
  ok('DISABLE_SCHEDULER=true starts nothing', startScheduler({ log: quiet() }) === null);
  process.env.DISABLE_SCHEDULER = '';
  const job = startScheduler({ log });
  ok('startScheduler returns a job and announces itself', !!job && typeof job.stop === 'function' && log.lines.log.some((l) => l.includes('Scheduler started')));
  const cr = globalThis.__CRON_STUB__;
  if (cr) ok('registered to run every minute ("* * * * *")', cr.expressions.length === 1 && cr.expressions[0] === '* * * * *', cr.expressions.join());
  job.stop();
}

// ---------- 8b. demo mode ----------
await section('Demo mode (public showcase site)');
{
  const demo = await import('./src/seedDemo.js');
  const dm = await import('./src/utils/demo.js');
  const bcrypt = (await import('bcrypt')).default;
  const r = await demo.seedDemo({ log: quiet() });
  const u = await db.prepare('SELECT * FROM users WHERE email = ?').get('demo@taskme.com');
  const all = await db.prepare('SELECT * FROM tasks WHERE user_id = ?').all(u.id);
  const count = async (sql, ...a) => (await db.prepare(sql).get(...a)).n;
  ok('seed creates the demo user (Asia/Kolkata) and 12 tasks, one of them in Trash', r.tasks === 12 && all.length === 12 && all.filter((x) => x.deleted_at).length === 1 && u.timezone === 'Asia/Kolkata');
  ok('the demo password is demo1234', await bcrypt.compare('demo1234', u.password_hash));
  const nowIso = new Date().toISOString();
  ok('mix of statuses, overdue, due-today and upcoming', all.some((x) => x.status === 'done') && all.some((x) => x.status === 'in_progress') && all.filter((x) => x.status !== 'done' && x.due_at < nowIso).length >= 3 && all.some((x) => x.due_at > nowIso));
  const nots = await db.prepare('SELECT * FROM notifications WHERE user_id = ?').all(u.id);
  ok('3 starter notifications (2 unread overdue + 1 welcome)', nots.length === 3 && nots.filter((n) => !n.is_read).length === 2);
  ok('past reminders and overdue dates are pre-marked as handled', all.filter((x) => x.reminder_at && x.reminder_at <= nowIso).every((x) => x.reminder_sent === 1) && all.filter((x) => x.status !== 'done' && x.due_at <= nowIso).every((x) => x.overdue_sent === 1));
  const send = sender(); const lg = quiet();
  await runReminderCycle({ send, log: lg }); await runOverdueCycle({ send, log: lg });
  ok('starting the scheduler right after seeding sends no burst of duplicates', send.sent.length === 0 && (await count('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', u.id)) === 3, `${send.sent.length} emails`);
  ok('seedDemoIfMissing does nothing when the demo user already exists', (await demo.seedDemoIfMissing({ log: quiet() })) === null && (await count('SELECT COUNT(*) AS n FROM tasks WHERE user_id = ?', u.id)) === 12);
  const r2 = await demo.seedDemo({ log: quiet() });
  ok('seedDemo again resets the demo data (no duplicates)', r2.userId !== u.id && (await count("SELECT COUNT(*) AS n FROM users WHERE email = 'demo@taskme.com'")) === 1 && (await count('SELECT COUNT(*) AS n FROM tasks')) === 12);
  await db.exec('DELETE FROM notifications; DELETE FROM tasks; DELETE FROM users WHERE id > 1;');
  ok('seedDemoIfMissing creates it on an empty (wiped) database', (await demo.seedDemoIfMissing({ log: quiet() })).tasks === 12);
  ok('isDemo reads DEMO_MODE=true only', dm.isDemo({ DEMO_MODE: 'true' }) && !dm.isDemo({ DEMO_MODE: 'false' }) && !dm.isDemo({}) && dm.DEMO_TASK_LIMIT === 100);
  const smtp = { SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'me@gmail.com', SMTP_PASS: 'abcdefghijklmnop' };
  ok('demo mode: email counts as NOT configured even with real SMTP settings', !email.isEmailConfigured({ ...smtp, DEMO_MODE: 'true' }) && email.isEmailConfigured({ ...smtp, DEMO_MODE: 'false' }));
  const nm = globalThis.__NODEMAILER_STUB__;
  if (nm) {
    const keep = { ...process.env };
    Object.assign(process.env, { ...smtp, DEMO_MODE: 'true' });
    const before = nm.mails.length; const l2 = quiet();
    const res = await email.sendEmail({ to: 'a@b.c', subject: 'x', html: '', text: 'x' }, { log: l2 });
    ok('demo mode: sendEmail only logs (dry run), nothing reaches the mail server', res.dryRun === true && nm.mails.length === before && l2.lines.log.some((l) => l.includes('DRY RUN')));
    Object.assign(process.env, { SMTP_HOST: keep.SMTP_HOST ?? '', SMTP_USER: keep.SMTP_USER ?? '', SMTP_PASS: keep.SMTP_PASS ?? '', DEMO_MODE: '' });
  }
}

// ---------- 9. security helpers ----------
await section('Input sanitising and JWT secret checks');
{
  await reset();
  const dirty = JSON.parse('{"title":"a\\u0000b\\u0007c","__proto__":{"admin":true},"nested":{"constructor":{"x":1},"ok":"fine\\n\\ttabs"},"list":["x\\u0001y",{"prototype":1,"k":"v"}]}');
  const c = sec.sanitizeValue(dirty);
  ok('removes control characters but keeps newlines and tabs', c.title === 'abc' && c.nested.ok === 'fine\n\ttabs' && c.list[0] === 'xy');
  ok('drops __proto__ / constructor / prototype keys', !Object.prototype.hasOwnProperty.call(c, '__proto__') && !('constructor' in c.nested && Object.prototype.hasOwnProperty.call(c.nested, 'constructor')) && !('prototype' in c.list[1]) && c.list[1].k === 'v' && ({}).admin === undefined);
  ok('plain values pass through untouched', sec.sanitizeValue(5) === 5 && sec.sanitizeValue(true) === true && sec.sanitizeValue(null) === null);
  let deep = {}; let cur = deep; for (let i = 0; i < 20; i++) { cur.a = {}; cur = cur.a; }
  ok('absurdly deep nesting is cut off', JSON.stringify(sec.sanitizeValue(deep)).includes('null'));
  let called = false; const req = { body: { t: 'a\u0000' } }; sec.sanitizeInput(req, {}, () => { called = true; });
  ok('middleware sanitises req.body and calls next()', called && req.body.t === 'a');
  ok('missing JWT_SECRET is fatal', sec.checkJwtSecret('', 'development').fatal === true);
  ok('placeholder secret: warning in development, fatal in production', sec.checkJwtSecret('change-me-to-a-long-random-string', 'development').fatal === false && !!sec.checkJwtSecret('change-me-to-a-long-random-string', 'development').message && sec.checkJwtSecret('change-me-to-a-long-random-string', 'production').fatal === true);
  ok('a long random secret passes silently', sec.checkJwtSecret('a'.repeat(48), 'production').message === '');
}

console.log(`\n=== ${pass} passed, ${fail} failed ===`);
try { await db.close(); } catch { /* already closed */ } // Windows cannot delete a database file that is still open
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.rmSync(DB_FILE + s, { force: true }); } catch { /* leftover temp file is harmless */ } }
process.exit(fail ? 1 : 0);
