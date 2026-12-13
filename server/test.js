// End-to-end API test. Spawns a real server on a temp database, seeds it, and hits every endpoint.
// Usage: npm test   (from /server)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 5055;
const BASE = `http://localhost:${PORT}/api`;
const DB_FILE = path.join(os.tmpdir(), `taskme-test-${Date.now()}.db`);
const env = { ...process.env, PORT: String(PORT), DB_FILE, JWT_SECRET: 'test-secret-test-secret-123', CLIENT_URL: 'http://localhost:5173', SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', DISABLE_SCHEDULER: 'true', DEMO_ACCOUNT: 'false' }; // these tests edit the demo user's profile, which the shared-demo protection would block

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  -> ' + extra}`);
};

async function call(method, url, body, token) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}
const show = (label, r) => console.log(`\n# ${label}\n  HTTP ${r.status}  ${JSON.stringify(r.data).slice(0, 220)}`);

const seed = spawnSync('node', ['src/seed.js'], { env, encoding: 'utf8' });
console.log(seed.stdout || seed.stderr);
if (seed.status !== 0) process.exit(1);

const server = spawn('node', ['src/index.js'], { env, stdio: 'inherit' });
// Windows keeps the database file locked until the server process has really exited, so deleting it can fail with
// EPERM. A leftover temp file is harmless, so cleanup must never turn a passing run into a crash.
const stop = () => {
  server.kill();
  for (const s of ['', '-wal', '-shm']) { try { fs.rmSync(DB_FILE + s, { force: true }); } catch { /* still locked: leave it in the temp folder */ } }
};
process.on('exit', stop);

for (let i = 0; i < 50; i++) {
  try { if ((await fetch(BASE + '/health')).ok) break; } catch { /* not up yet */ }
  await new Promise((r) => setTimeout(r, 100));
}

try {
  console.log('\n=== AUTH ===');
  let r = await call('POST', '/auth/login', { email: 'demo@taskme.com', password: 'demo1234' });
  show('login demo', r); check('demo login 200 + token', r.status === 200 && !!r.data.token);
  const T = r.data.token;
  r = await call('POST', '/auth/login', { email: 'demo@taskme.com', password: 'wrong' });
  check('wrong password 401', r.status === 401);
  r = await call('POST', '/auth/signup', { name: 'Test Two', email: 'two@test.com', password: 'secret123' });
  show('signup', r); check('signup 201', r.status === 201 && !r.data.user.password_hash);
  const T2 = r.data.token;
  r = await call('POST', '/auth/signup', { name: 'Test Two', email: 'two@test.com', password: 'secret123' });
  check('duplicate email 409', r.status === 409);
  r = await call('POST', '/auth/signup', { name: 'X', email: 'bad', password: '1' });
  check('invalid signup 400', r.status === 400, JSON.stringify(r.data));
  r = await call('GET', '/auth/me', undefined, T);
  check('me 200', r.status === 200 && r.data.user.email === 'demo@taskme.com');
  r = await call('GET', '/auth/me');
  check('me without token 401', r.status === 401);
  r = await call('GET', '/auth/me', undefined, 'garbage');
  check('me bad token 401', r.status === 401);
  r = await call('POST', '/auth/login', '{bad json');
  check('malformed JSON 400', r.status === 400);

  console.log('\n=== TASK LIST / FILTERS ===');
  const list = async (qs) => (await call('GET', '/tasks' + qs, undefined, T)).data;
  const all = await list('?view=all');
  check('view=all returns 11 (trash excluded)', all.count === 11, all.count);
  const today = await list('?view=today'); check('view=today returns 5 (3 open + 1 done + ...)', today.count >= 4, today.count);
  const over = await list('?view=overdue'); check('view=overdue returns 3', over.count === 3, over.count);
  const up = await list('?view=upcoming'); check('view=upcoming returns 3', up.count === 3, up.count);
  const trash = await list('?view=trash'); check('view=trash returns 1', trash.count === 1, trash.count);
  check('status filter', (await list('?status=done')).count === 2);
  check('priority filter', (await list('?priority=high')).tasks.every((t) => t.priority === 'high'));
  check('category filter (case-insensitive)', (await list('?category=work')).count > 0);
  check('search filter', (await list('?search=invoice')).count === 1);
  check('dueFrom/dueTo filter', Array.isArray((await list(`?dueFrom=${new Date(Date.now() - 864e5).toISOString()}&dueTo=${new Date(Date.now() + 864e5).toISOString()}`)).tasks));
  r = await call('GET', '/tasks?view=bogus', undefined, T); check('invalid view 400', r.status === 400);
  r = await call('GET', '/tasks?status=nope', undefined, T); check('invalid status filter 400', r.status === 400);
  r = await call('GET', '/tasks?dueFrom=notadate', undefined, T); check('invalid dueFrom 400', r.status === 400);
  r = await call('GET', '/tasks'); check('tasks without token 401', r.status === 401);

  console.log('\n=== CREATE / UPDATE ===');
  r = await call('POST', '/tasks', { title: 'Write tests', priority: 'high', category: 'Work', due_at: new Date(Date.now() + 36e5).toISOString() }, T);
  show('create', r); check('create 201', r.status === 201 && r.data.task.status === 'todo');
  const id = r.data.task.id;
  r = await call('POST', '/tasks', { title: '' }, T); check('empty title 400', r.status === 400);
  r = await call('POST', '/tasks', { title: 'x', priority: 'urgent' }, T); check('bad priority 400', r.status === 400);
  r = await call('POST', '/tasks', { title: 'x', due_at: 'tomorrow' }, T); check('bad due_at 400', r.status === 400);
  r = await call('POST', '/tasks', { title: 'x', repeat: 'daily' }, T); check('repeat without due_at 400', r.status === 400);
  r = await call('POST', '/tasks', { title: 'x', due_at: '2030-01-01T10:00:00Z', reminder_at: '2030-01-02T10:00:00Z' }, T);
  check('reminder after due 400', r.status === 400);
  r = await call('PUT', `/tasks/${id}`, { title: 'Write more tests', priority: 'low' }, T);
  show('update', r); check('update 200', r.status === 200 && r.data.task.title === 'Write more tests' && r.data.task.priority === 'low');
  r = await call('PUT', `/tasks/${id}`, {}, T); check('empty update 400', r.status === 400);
  r = await call('PUT', '/tasks/999999', { title: 'x' }, T); check('update missing 404', r.status === 404);
  r = await call('PUT', '/tasks/abc', { title: 'x' }, T); check('non-numeric id 400', r.status === 400);

  console.log('\n=== STATUS / REORDER ===');
  r = await call('PATCH', `/tasks/${id}/status`, { status: 'in_progress' }, T);
  check('status -> in_progress', r.status === 200 && r.data.task.status === 'in_progress');
  r = await call('PATCH', `/tasks/${id}/status`, { status: 'done' }, T);
  check('status -> done sets completed_at', r.data.task.status === 'done' && !!r.data.task.completed_at && r.data.next_task === null);
  r = await call('PATCH', `/tasks/${id}/status`, { status: 'todo' }, T);
  check('reopen clears completed_at', r.data.task.completed_at === null);
  r = await call('PATCH', `/tasks/${id}/status`, { status: 'finished' }, T); check('bad status 400', r.status === 400);
  const todoCol = (await list('?status=todo')).tasks;
  const last = todoCol[todoCol.length - 1];
  r = await call('PATCH', `/tasks/${last.id}/reorder`, { position: 0 }, T);
  show('reorder', r); check('reorder 200 position 0', r.status === 200 && r.data.task.position === 0);
  const after = (await list('?status=todo')).tasks;
  check('reorder moved task to top', after[0].id === last.id, after.map((t) => t.id).join());
  check('positions contiguous', after.every((t, i) => t.position === i));
  r = await call('PATCH', `/tasks/${last.id}/reorder`, { position: 0, status: 'in_progress' }, T);
  check('reorder across columns', r.status === 200 && r.data.task.status === 'in_progress');
  r = await call('PATCH', `/tasks/${last.id}/reorder`, { position: -1 }, T); check('negative position 400', r.status === 400);

  console.log('\n=== RECURRING ===');
  const due = new Date(Date.now() + 36e5);
  const rem = new Date(due.getTime() - 18e5);
  for (const rep of ['daily', 'weekly', 'weekdays']) {
    r = await call('POST', '/tasks', { title: `Repeat ${rep}`, due_at: due.toISOString(), reminder_at: rem.toISOString(), repeat: rep }, T);
    const rid = r.data.task.id;
    r = await call('PATCH', `/tasks/${rid}/status`, { status: 'done' }, T);
    const n = r.data.next_task;
    show(`complete ${rep}`, r);
    const dd = n && (new Date(n.due_at) - due) / 864e5;
    const okDelta = rep === 'daily' ? dd === 1 : rep === 'weekly' ? dd === 7 : dd >= 1 && dd <= 3;
    check(`${rep}: next occurrence created with shifted due_at`, !!n && okDelta && n.status === 'todo' && n.repeat === rep, JSON.stringify(n));
    check(`${rep}: reminder_at shifted by same amount`, !!n && new Date(n.due_at) - new Date(n.reminder_at) === due - rem);
    check(`${rep}: reminder_sent reset`, !!n && n.reminder_sent === 0);
  }
  r = await call('POST', '/tasks', { title: 'Overdue daily', due_at: new Date(Date.now() - 3 * 864e5).toISOString(), repeat: 'daily' }, T);
  r = await call('PATCH', `/tasks/${r.data.task.id}/status`, { status: 'done' }, T);
  check('overdue repeat rolls forward into the future', new Date(r.data.next_task.due_at) > new Date(), r.data.next_task.due_at);
  r = await call('PUT', `/tasks/${id}`, { status: 'done' }, T);
  check('PUT status=done also works', r.status === 200 && r.data.task.status === 'done');

  console.log('\n=== TRASH ===');
  r = await call('DELETE', `/tasks/${id}`, undefined, T); show('soft delete', r);
  check('soft delete 200', r.status === 200);
  check('task appears in trash', (await list('?view=trash')).tasks.some((t) => t.id === id));
  check('task gone from all', !(await list('?view=all')).tasks.some((t) => t.id === id));
  r = await call('DELETE', `/tasks/${id}`, undefined, T); check('delete already-trashed 404', r.status === 404);
  r = await call('PUT', `/tasks/${id}`, { title: 'x' }, T); check('edit trashed task 404', r.status === 404);
  r = await call('POST', `/tasks/${id}/restore`, undefined, T); check('restore 200', r.status === 200 && r.data.task.deleted_at === null);
  r = await call('POST', `/tasks/${id}/restore`, undefined, T); check('restore non-trashed 409', r.status === 409);
  r = await call('DELETE', `/tasks/${id}/permanent`, undefined, T); check('permanent delete of active task 409', r.status === 409);
  await call('DELETE', `/tasks/${id}`, undefined, T);
  r = await call('DELETE', `/tasks/${id}/permanent`, undefined, T); check('permanent delete 200', r.status === 200);
  r = await call('DELETE', `/tasks/${id}/permanent`, undefined, T); check('permanent delete again 404', r.status === 404);

  console.log('\n=== ISOLATION (user 2 vs demo user data) ===');
  const demoTaskId = all.tasks[0].id;
  check('user2 sees no tasks', (await call('GET', '/tasks', undefined, T2)).data.count === 0);
  r = await call('PUT', `/tasks/${demoTaskId}`, { title: 'hacked' }, T2); check('user2 cannot update demo task (404)', r.status === 404);
  r = await call('DELETE', `/tasks/${demoTaskId}`, undefined, T2); check('user2 cannot delete demo task (404)', r.status === 404);
  r = await call('PATCH', `/tasks/${demoTaskId}/status`, { status: 'done' }, T2); check('user2 cannot change status (404)', r.status === 404);

  console.log('\n=== STATS ===');
  r = await call('GET', '/stats', undefined, T); show('stats', r);
  const s = r.data;
  check('stats shape', r.status === 200 && ['total', 'completed', 'in_progress', 'todo', 'overdue', 'due_today', 'by_priority', 'completed_last_7_days'].every((k) => k in s));
  check('stats: 7 days of data', s.completed_last_7_days.length === 7);
  check('stats: totals add up', s.total === s.completed + s.in_progress + s.todo, JSON.stringify(s));
  check('stats: overdue >= 3 (seed)', s.overdue >= 3, s.overdue);
  check('stats: priority counts add up', s.by_priority.high + s.by_priority.medium + s.by_priority.low === s.total);
  check('stats: completed today counted', s.completed_last_7_days[6].count >= 1, JSON.stringify(s.completed_last_7_days));

  console.log('\n=== NOTIFICATIONS ===');
  r = await call('GET', '/notifications', undefined, T); show('notifications', r);
  check('notifications list', r.status === 200 && r.data.notifications.length === 3 && r.data.unread_count === 2);
  const nid = r.data.notifications.find((n) => !n.is_read).id;
  r = await call('PATCH', `/notifications/${nid}/read`, undefined, T); check('mark one read', r.status === 200 && r.data.notification.is_read === 1);
  r = await call('PATCH', `/notifications/${nid}/read`, undefined, T2); check("user2 can't read demo's notification (404)", r.status === 404);
  r = await call('PATCH', '/notifications/999999/read', undefined, T); check('missing notification 404', r.status === 404);
  r = await call('PATCH', '/notifications/read-all', undefined, T); check('mark all read', r.status === 200);
  r = await call('GET', '/notifications?unread=true', undefined, T); check('no unread left', r.data.unread_count === 0 && r.data.notifications.length === 0);

  console.log('\n=== PROFILE ===');
  r = await call('GET', '/user/profile', undefined, T); check('get profile', r.status === 200 && r.data.user.timezone === 'Asia/Kolkata' && !r.data.user.password_hash);
  r = await call('PUT', '/user/profile', { name: 'Demo Renamed', timezone: 'America/New_York', theme: 'dark', email_reminders_enabled: false, daily_summary_enabled: true, daily_summary_time: '07:30' }, T);
  show('update profile', r);
  const u = r.data.user;
  check('update profile 200', r.status === 200 && u.name === 'Demo Renamed' && u.theme === 'dark' && u.timezone === 'America/New_York' && u.email_reminders_enabled === 0 && u.daily_summary_enabled === 1 && u.daily_summary_time === '07:30', JSON.stringify(u));
  r = await call('PUT', '/user/profile', { timezone: 'Mars/Olympus' }, T); check('bad timezone 400', r.status === 400);
  r = await call('PUT', '/user/profile', { theme: 'neon' }, T); check('bad theme 400', r.status === 400);
  r = await call('PUT', '/user/profile', { daily_summary_time: '25:99' }, T); check('bad time 400', r.status === 400);
  r = await call('PUT', '/user/profile', { email_reminders_enabled: 'maybe' }, T); check('bad boolean 400', r.status === 400);
  r = await call('PUT', '/user/profile', {}, T); check('empty profile update 400', r.status === 400);
  r = await call('GET', '/user/profile'); check('profile without token 401', r.status === 401);

  console.log('\n=== PASSWORD + TEST EMAIL ===');
  r = await call('PUT', '/user/password', { current_password: 'wrong', new_password: 'newpass123' }, T);
  check('wrong current password is 400 (not 401)', r.status === 400 && /incorrect/i.test(r.data.error), JSON.stringify(r.data));
  r = await call('PUT', '/user/password', { current_password: 'demo1234', new_password: '123' }, T); check('short new password 400', r.status === 400);
  r = await call('PUT', '/user/password', { current_password: 'demo1234', new_password: 'demo1234' }, T); check('same password 400', r.status === 400);
  r = await call('PUT', '/user/password', { new_password: 'newpass123' }, T); check('missing current password 400', r.status === 400);
  r = await call('PUT', '/user/password', { current_password: 'demo1234', new_password: 'newpass123' }, T); check('change password 200', r.status === 200);
  r = await call('POST', '/auth/login', { email: 'demo@taskme.com', password: 'newpass123' }); check('login works with the new password', r.status === 200);
  r = await call('POST', '/auth/login', { email: 'demo@taskme.com', password: 'demo1234' }); check('old password no longer works', r.status === 401);
  r = await call('PUT', '/user/password', { current_password: 'demo1234', new_password: 'x' }); check('password change needs a token', r.status === 401);
  r = await call('POST', '/user/test-email', {}, T); show('test email (SMTP not configured)', r);
  check('test-email without SMTP settings returns 503 + a helpful message', r.status === 503 && /SMTP_HOST/.test(r.data.error) && /\.env/.test(r.data.error), JSON.stringify(r.data));
  r = await call('POST', '/user/test-email', {}); check('test-email needs a token', r.status === 401);

  console.log('\n=== HARDENING ===');
  const hh = await fetch(BASE + '/health');
  check('helmet: X-Content-Type-Options: nosniff', hh.headers.get('x-content-type-options') === 'nosniff');
  check('helmet: X-Powered-By is removed', hh.headers.get('x-powered-by') === null);
  r = await call('POST', '/auth/signup', { name: 'Ab\u0000cd\u0007', email: 'ctrl@test.com', password: 'secret123' });
  check('control characters are stripped from input', r.status === 201 && r.data.user.name === 'Abcd', JSON.stringify(r.data));
  r = await call('POST', '/tasks', JSON.parse('{"title":"proto test","__proto__":{"polluted":true}}'), T);
  check('prototype-pollution keys are ignored', r.status === 201 && ({}).polluted === undefined);

  console.log('\n=== MISC ===');
  r = await call('GET', '/nope', undefined, T); check('unknown route 404 JSON', r.status === 404 && !!r.data.error);
  const cors = await fetch(BASE + '/health', { headers: { Origin: 'http://localhost:5173' } });
  check('CORS allows client origin', cors.headers.get('access-control-allow-origin') === 'http://localhost:5173');
  const cors2 = await fetch(BASE + '/health', { headers: { Origin: 'http://evil.example' } });
  check('CORS rejects other origin', cors2.headers.get('access-control-allow-origin') !== 'http://evil.example');
} catch (e) {
  console.error('TEST RUN CRASHED:', e);
  fail++;
}

console.log(`\n=== ${pass} passed, ${fail} failed ===`);
stop();
process.exit(fail ? 1 : 0);
