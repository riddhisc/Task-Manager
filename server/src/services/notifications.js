import db from '../db.js';

export async function createNotification(userId, taskId, message) {
  await db.prepare('INSERT INTO notifications (user_id, task_id, message) VALUES (?,?,?)').run(userId, taskId ?? null, message);
}
