import db from '../db.js';

export function createNotification(userId, taskId, message) {
  db.prepare('INSERT INTO notifications (user_id, task_id, message) VALUES (?,?,?)').run(userId, taskId ?? null, message);
}
