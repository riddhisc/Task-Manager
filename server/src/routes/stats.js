import { Router } from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { dayBounds, dateKey } from '../utils/time.js';

const router = Router();

// Sections are stored in the task's category. Anything that is not clearly Work or Finance counts as Personal.
// (Keep these word lists in step with client/src/lib/sections.js.)
const CAT = "LOWER(TRIM(COALESCE(category, '')))";
const WORK = "('work','office','job')";
const FINANCE = "('finance','money','bills','budget')";
const SECTION_SQL = {
  work: `${CAT} IN ${WORK}`,
  finance: `${CAT} IN ${FINANCE}`,
  personal: `${CAT} NOT IN ${WORK} AND ${CAT} NOT IN ${FINANCE}`,
};
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const uid = req.user.id;
    const tz = req.user.timezone;
    const { start, end } = dayBounds(tz);
    const nowIso = new Date().toISOString();
    const one = async (sql, ...a) => (await db.prepare(sql).get(uid, ...a)).n;
    const sec = SECTION_SQL[req.query.section] ? ` AND (${SECTION_SQL[req.query.section]})` : '';
    const base = `SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND deleted_at IS NULL${sec}`;

    const byPriority = { high: 0, medium: 0, low: 0 };
    for (const r of await db.prepare(`SELECT priority, COUNT(*) AS n FROM tasks WHERE user_id = ?
                                AND deleted_at IS NULL${sec} GROUP BY priority`).all(uid)) byPriority[r.priority] = r.n;

    // last 7 days (today and the 6 before), bucketed in the user's timezone
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(dateKey(new Date(Date.now() - i * 86400000), tz));
    const counts = Object.fromEntries(days.map((d) => [d, 0]));
    const done = await db.prepare(`SELECT completed_at FROM tasks WHERE user_id = ? AND deleted_at IS NULL${sec}
                             AND status = 'done' AND completed_at >= ?`)
      .all(uid, new Date(Date.now() - 8 * 86400000).toISOString());
    for (const r of done) {
      const k = dateKey(new Date(r.completed_at), tz);
      if (k in counts) counts[k]++;
    }

    res.json({
      total: await one(base),
      completed: await one(`${base} AND status = 'done'`),
      in_progress: await one(`${base} AND status = 'in_progress'`),
      todo: await one(`${base} AND status = 'todo'`),
      overdue: await one(`${base} AND status != 'done' AND due_at < ?`, nowIso),
      due_today: await one(`${base} AND status != 'done' AND due_at >= ? AND due_at < ?`, start, end),
      by_priority: byPriority,
      completed_last_7_days: days.map((date) => ({ date, count: counts[date] })),
    });
  } catch (e) { next(e); }
});

export default router;
