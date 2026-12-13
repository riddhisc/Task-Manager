import { Router } from 'express';
import bcrypt from 'bcrypt';
import db from '../db.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { HttpError, str, EMAIL_RE } from '../utils/validate.js';
import { isValidTimezone } from '../utils/time.js';

const router = Router();

export function publicUser(u) {
  const { password_hash, ...rest } = u;
  return rest;
}

router.post('/signup', async (req, res, next) => {
  try {
    if (process.env.ALLOW_SIGNUP === 'false') throw new HttpError(403, 'Sign-ups are turned off on this server.');
    const b = req.body || {};
    const name = str(b.name, 'name', { required: true, min: 2, max: 80 });
    const email = str(b.email, 'email', { required: true, max: 254 }).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'email is not a valid email address');
    const password = str(b.password, 'password', { required: true, min: 6, max: 100 });
    let timezone = 'Asia/Kolkata';
    if (b.timezone !== undefined) {
      timezone = str(b.timezone, 'timezone', { required: true });
      if (!isValidTimezone(timezone)) throw new HttpError(400, 'timezone is not a valid IANA timezone');
    }
    const taken = new HttpError(409, 'An account with this email already exists');
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw taken;
    const hash = await bcrypt.hash(password, 10);
    let info;
    try {
      info = await db.prepare('INSERT INTO users (name, email, password_hash, timezone) VALUES (?,?,?,?)')
        .run(name, email, hash, timezone);
    } catch (e) {
      // two sign-ups with the same email at the same moment: the database's UNIQUE rule is the final referee
      if (/UNIQUE|constraint/i.test(String(e.message))) throw taken;
      throw e;
    }
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const b = req.body || {};
    const email = str(b.email, 'email', { required: true }).toLowerCase();
    const password = str(b.password, 'password', { required: true, max: 100 });
    const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const ok = user && await bcrypt.compare(password, user.password_hash);
    if (!ok) throw new HttpError(401, 'Invalid email or password');
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
