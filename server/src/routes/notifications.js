import { Router } from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, intId } from '../utils/validate.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const unreadOnly = req.query.unread === 'true' || req.query.unread === '1';
  const rows = db.prepare(`SELECT * FROM notifications WHERE user_id = ? ${unreadOnly ? 'AND is_read = 0' : ''}
                           ORDER BY created_at DESC, id DESC LIMIT 100`).all(req.user.id);
  const unread = db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user.id).n;
  res.json({ notifications: rows, unread_count: unread });
});

router.patch('/read-all', (req, res) => {
  const info = db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
  res.json({ message: 'All notifications marked as read', updated: info.changes });
});

router.patch('/:id/read', (req, res, next) => {
  try {
    const id = intId(req.params.id);
    const n = db.prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!n) throw new HttpError(404, 'Notification not found');
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ notification: { ...n, is_read: 1 } });
  } catch (e) { next(e); }
});

export default router;
