import cron from 'node-cron';
import db from '../db.js';
import { appUrl, sendEmail } from './email.js';
import { overdueEmail, reminderEmail, summaryEmail, formatWhen } from './emailTemplates.js';
import { createNotification } from './notifications.js';
import { dayBounds, localParts } from '../utils/time.js';

export const MAX_ATTEMPTS = 3;          // email tries per reminder / overdue alert / summary
const STALE_DAYS = 7;                   // don't alert about things that went stale while the server was off
const QUIET_MINUTES = 10;               // hold the overdue alert if a reminder email just went out (avoids two emails in a row)
const SUMMARY_WINDOW_MIN = 60;          // send the daily summary within an hour of the chosen time, never hours later
const SUMMARY_OVERDUE_DAYS = 30;
const MIN = 60000;
const DAY = 86400000;

const pad = (n) => String(n).padStart(2, '0');
const userOf = (row) => ({ name: row.user_name, email: row.user_email, timezone: row.user_tz });

const JOIN_COLS = `t.*, u.email AS user_email, u.name AS user_name, u.timezone AS user_tz,
                   u.email_reminders_enabled AS user_email_on`;

const KINDS = {
  reminder: {
    sent: 'reminder_sent', attempts: 'reminder_attempts', template: reminderEmail,
    message: (t, tz) => `Reminder: "${t.title}"${t.due_at ? ` is due ${formatWhen(t.due_at, tz)}` : ' needs your attention'}.`,
  },
  overdue: {
    sent: 'overdue_sent', attempts: 'overdue_attempts', template: overdueEmail,
    message: (t, tz) => `Overdue: "${t.title}" was due ${formatWhen(t.due_at, tz)}.`,
  },
};

/**
 * Delivers one reminder or overdue alert.
 * "Claim first": the sent-flag is set BEFORE emailing (and only if it was still 0), so the same alert can never go out
 * twice, not from overlapping runs and not after a restart. If the email fails the claim is released for a retry on the
 * next cycle; after MAX_ATTEMPTS the in-app notification is still created and we stop trying.
 */
async function deliver(kind, row, now, send, log) {
  const k = KINDS[kind];
  const stamp = kind === 'reminder';
  const claim = stamp
    ? await db.prepare(`UPDATE tasks SET ${k.sent} = 1, reminder_sent_at = ? WHERE id = ? AND ${k.sent} = 0`).run(now.toISOString(), row.id)
    : await db.prepare(`UPDATE tasks SET ${k.sent} = 1 WHERE id = ? AND ${k.sent} = 0`).run(row.id);
  if (claim.changes !== 1) return 'skipped';

  let failure = null;
  if (row.user_email_on) {
    try {
      await send({ to: row.user_email, ...k.template({ task: row, user: userOf(row), now, appUrl: appUrl() }) });
    } catch (e) {
      failure = e;
    }
  }

  if (failure) {
    const attempts = (row[k.attempts] || 0) + 1;
    if (attempts < MAX_ATTEMPTS) {
      await db.prepare(`UPDATE tasks SET ${k.sent} = 0, ${k.attempts} = ?${stamp ? ', reminder_sent_at = NULL' : ''} WHERE id = ?`).run(attempts, row.id);
      log.warn(`[scheduler] ${kind} email for task #${row.id} failed (attempt ${attempts}/${MAX_ATTEMPTS}), will retry next cycle: ${failure.message}`);
      return 'retry';
    }
    await db.prepare(`UPDATE tasks SET ${k.attempts} = ? WHERE id = ?`).run(attempts, row.id);
    log.error(`[scheduler] ${kind} email for task #${row.id} failed ${MAX_ATTEMPTS} times, giving up (in-app notification still created): ${failure.message}`);
  }

  await createNotification(row.user_id, row.id, k.message(row, row.user_tz));
  log.log(`[scheduler] ${kind} handled for task #${row.id} "${row.title}" -> ${row.user_email_on ? (failure ? 'email failed, in-app only' : 'email + in-app') : 'in-app only (email reminders are off)'}`);
  return failure ? 'gave_up' : 'sent';
}

export async function runReminderCycle({ now: nowIn = new Date(), send = sendEmail, log = console } = {}) {
  const now = new Date(nowIn); // accepts a Date, ISO string or timestamp
  const rows = await db.prepare(`
    SELECT ${JOIN_COLS} FROM tasks t JOIN users u ON u.id = t.user_id
    WHERE t.reminder_at IS NOT NULL AND t.reminder_at <= ? AND t.reminder_at >= ?
      AND t.reminder_sent = 0 AND t.reminder_attempts < ? AND t.status != 'done' AND t.deleted_at IS NULL
    ORDER BY t.reminder_at`).all(now.toISOString(), new Date(now - STALE_DAYS * DAY).toISOString(), MAX_ATTEMPTS);
  const out = { sent: 0, retry: 0, gave_up: 0 };
  for (const row of rows) {
    try {
      const r = await deliver('reminder', row, now, send, log);
      if (out[r] !== undefined) out[r]++;
    } catch (e) {
      log.error(`[scheduler] unexpected error on reminder for task #${row.id}: ${e.message}`);
    }
  }
  return out;
}

export async function runOverdueCycle({ now: nowIn = new Date(), send = sendEmail, log = console } = {}) {
  const now = new Date(nowIn); // accepts a Date, ISO string or timestamp
  const rows = await db.prepare(`
    SELECT ${JOIN_COLS} FROM tasks t JOIN users u ON u.id = t.user_id
    WHERE t.due_at IS NOT NULL AND t.due_at <= ? AND t.due_at >= ?
      AND t.overdue_sent = 0 AND t.overdue_attempts < ? AND t.status != 'done' AND t.deleted_at IS NULL
      AND (t.reminder_sent_at IS NULL OR t.reminder_sent_at <= ?)
    ORDER BY t.due_at`).all(now.toISOString(), new Date(now - STALE_DAYS * DAY).toISOString(), MAX_ATTEMPTS,
    new Date(now - QUIET_MINUTES * MIN).toISOString());
  const out = { sent: 0, retry: 0, gave_up: 0 };
  for (const row of rows) {
    try {
      const r = await deliver('overdue', row, now, send, log);
      if (out[r] !== undefined) out[r]++;
    } catch (e) {
      log.error(`[scheduler] unexpected error on overdue alert for task #${row.id}: ${e.message}`);
    }
  }
  return out;
}

async function summaryTasks(user, now) {
  const { start, end } = dayBounds(user.timezone, now);
  const rows = await db.prepare(`
    SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL AND status != 'done'
      AND due_at IS NOT NULL AND due_at < ? AND due_at >= ? ORDER BY due_at`)
    .all(user.id, end, new Date(now - SUMMARY_OVERDUE_DAYS * DAY).toISOString());
  return { overdue: rows.filter((t) => t.due_at < start), today: rows.filter((t) => t.due_at >= start) };
}

/** Sends each user's daily summary at THEIR chosen time in THEIR timezone, at most once per local day. */
export async function runSummaryCycle({ now: nowIn = new Date(), send = sendEmail, log = console } = {}) {
  const now = new Date(nowIn); // accepts a Date, ISO string or timestamp
  const users = await db.prepare('SELECT * FROM users WHERE daily_summary_enabled = 1').all();
  const out = { sent: 0, skipped_empty: 0, retry: 0, gave_up: 0 };
  for (const u of users) {
    try {
      const p = localParts(now, u.timezone);
      const today = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
      const [sh, sm] = String(u.daily_summary_time || '08:00').split(':').map(Number);
      const sinceTarget = (p.h * 60 + p.mi) - (sh * 60 + sm);
      if (sinceTarget < 0 || sinceTarget > SUMMARY_WINDOW_MIN) continue;
      if (u.last_summary_date === today) continue;
      const failedToday = u.summary_attempt_day === today ? u.summary_attempts : 0;
      if (failedToday >= MAX_ATTEMPTS) continue;

      const claim = await db.prepare('UPDATE users SET last_summary_date = ? WHERE id = ? AND (last_summary_date IS NULL OR last_summary_date != ?)')
        .run(today, u.id, today);
      if (claim.changes !== 1) continue;

      const { overdue, today: dueToday } = await summaryTasks(u, now);
      if (!overdue.length && !dueToday.length) { out.skipped_empty++; log.log(`[scheduler] summary skipped for ${u.email}: nothing due today`); continue; }

      try {
        await send({ to: u.email, ...summaryEmail({ user: u, overdue, today: dueToday, now, appUrl: appUrl() }) });
        await db.prepare('UPDATE users SET summary_attempts = 0 WHERE id = ?').run(u.id);
        out.sent++;
        log.log(`[scheduler] daily summary sent to ${u.email} (${dueToday.length} today, ${overdue.length} overdue)`);
      } catch (e) {
        const attempts = failedToday + 1;
        await db.prepare('UPDATE users SET last_summary_date = ?, summary_attempts = ?, summary_attempt_day = ? WHERE id = ?')
          .run(attempts < MAX_ATTEMPTS ? u.last_summary_date : today, attempts, today, u.id);
        if (attempts < MAX_ATTEMPTS) { out.retry++; log.warn(`[scheduler] summary email to ${u.email} failed (attempt ${attempts}/${MAX_ATTEMPTS}), will retry: ${e.message}`); }
        else { out.gave_up++; log.error(`[scheduler] summary email to ${u.email} failed ${MAX_ATTEMPTS} times, giving up for today: ${e.message}`); }
      }
    } catch (e) {
      log.error(`[scheduler] unexpected error on summary for user #${u.id}: ${e.message}`);
    }
  }
  return out;
}

let running = false;

/** One full pass: reminders, then overdue alerts, then summaries. Never throws; skips if the previous pass is still running. */
export async function runCycle(opts = {}) {
  const log = opts.log || console;
  if (running) { log.warn('[scheduler] previous cycle still running, skipping this tick'); return { skipped: true }; }
  running = true;
  try {
    const reminders = await runReminderCycle(opts);
    const overdue = await runOverdueCycle(opts);
    const summaries = await runSummaryCycle(opts);
    return { reminders, overdue, summaries };
  } catch (e) {
    log.error(`[scheduler] cycle failed: ${e.stack || e.message}`);
    return { error: e.message };
  } finally {
    running = false;
  }
}

export function startScheduler({ log = console } = {}) {
  if (process.env.DISABLE_SCHEDULER === 'true') { log.log('Scheduler disabled (DISABLE_SCHEDULER=true).'); return null; }
  const job = cron.schedule('* * * * *', () => { runCycle({ log }); });
  // Catch up right after (re)start instead of waiting for the next minute boundary.
  const t = setTimeout(() => { runCycle({ log }); }, 3000);
  t.unref?.();
  log.log('Scheduler started: checking reminders, overdue tasks and daily summaries every minute.');
  return job;
}
