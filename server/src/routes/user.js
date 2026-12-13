import { Router } from 'express';
import bcrypt from 'bcrypt';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser } from './auth.js';
import { HttpError, str, oneOf, bool01, THEMES, TIME_RE } from '../utils/validate.js';
import { isValidTimezone } from '../utils/time.js';
import { appUrl, describeEmailError, isEmailConfigured, NOT_CONFIGURED_MESSAGE, sendEmail } from '../services/email.js';
import { testEmail } from '../services/emailTemplates.js';
import { isDemo, isDemoUser } from '../utils/demo.js';

const router = Router();
router.use(requireAuth);

router.get('/profile', (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/profile', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (isDemoUser(req.user) && Object.keys(b).some((k) => k !== 'theme')) {
      throw new HttpError(403, 'The shared demo account cannot be edited. Create your own account to change your profile.');
    }
    const f = {};
    if (b.name !== undefined) f.name = str(b.name, 'name', { required: true, min: 2, max: 80 });
    if (b.timezone !== undefined) {
      f.timezone = str(b.timezone, 'timezone', { required: true });
      if (!isValidTimezone(f.timezone)) throw new HttpError(400, 'timezone is not a valid IANA timezone');
    }
    if (b.theme !== undefined) f.theme = oneOf(b.theme, THEMES, 'theme');
    if (b.email_reminders_enabled !== undefined) f.email_reminders_enabled = bool01(b.email_reminders_enabled, 'email_reminders_enabled');
    if (b.daily_summary_enabled !== undefined) f.daily_summary_enabled = bool01(b.daily_summary_enabled, 'daily_summary_enabled');
    if (b.daily_summary_time !== undefined) {
      if (typeof b.daily_summary_time !== 'string' || !TIME_RE.test(b.daily_summary_time)) {
        throw new HttpError(400, 'daily_summary_time must be in HH:MM 24-hour format');
      }
      f.daily_summary_time = b.daily_summary_time;
    }
    const cols = Object.keys(f);
    if (!cols.length) throw new HttpError(400, 'No valid fields to update');
    await db.prepare(`UPDATE users SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
      .run(...cols.map((c) => f[c]), req.user.id);
    res.json({ user: publicUser(await db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
  } catch (e) { next(e); }
});

// Change password. A wrong current password is a 400 (not 401) so the client does not treat it as an expired session.
router.put('/password', async (req, res, next) => {
  try {
    if (isDemo() || isDemoUser(req.user)) throw new HttpError(403, 'Password changes are disabled for the shared demo account.');
    const b = req.body || {};
    const current = str(b.current_password, 'current_password', { required: true, max: 100 });
    const next_ = str(b.new_password, 'new_password', { required: true, min: 6, max: 100 });
    if (!(await bcrypt.compare(current, req.user.password_hash))) {
      throw new HttpError(400, 'Current password is incorrect');
    }
    if (current === next_) throw new HttpError(400, 'New password must be different from the current password');
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(next_, 10), req.user.id);
    res.json({ message: 'Password updated' });
  } catch (e) { next(e); }
});

// Sends a real test email to the signed-in user so they can verify their SMTP setup.
//  503 = server has no SMTP settings, 502 = SMTP is set up but sending failed (with a human explanation).
router.post('/test-email', async (req, res, next) => {
  try {
    if (isDemo()) throw new HttpError(403, 'Sending email is disabled in the demo. Reminders show up as in-app notifications instead.');
    if (!isEmailConfigured()) throw new HttpError(503, NOT_CONFIGURED_MESSAGE);
    try {
      await sendEmail({ to: req.user.email, ...testEmail({ user: req.user, appUrl: appUrl() }) }, { strict: true });
    } catch (e) {
      console.error(`[email] test email to ${req.user.email} failed: ${e.message}`);
      throw new HttpError(502, describeEmailError(e));
    }
    res.json({ sent: true, message: `Test email sent to ${req.user.email}. Check your inbox (and the spam folder).` });
  } catch (e) { next(e); }
});

export default router;
