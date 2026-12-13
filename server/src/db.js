// Database layer. Everything is async, and there are two storage back-ends behind one small API:
//
//   * HOSTED (production): set TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN). Data lives in a free hosted SQLite database
//     (Turso), so accounts and tasks survive every restart, sleep and redeploy of the web server.
//   * LOCAL (development / tests): a SQLite file on disk (DB_FILE, default server/taskme.db) via Node's built-in
//     `node:sqlite`. Needs Node 22.13 or newer. On a host with a throw-away disk this file is wiped on every deploy,
//     which is exactly why production must use the hosted database.
//
// Usage (same shape as before, but every call returns a Promise):
//   await db.prepare('SELECT * FROM users WHERE id = ?').get(id)     // one row or undefined
//   await db.prepare('SELECT ...').all(a, b)                          // array of rows
//   await db.prepare('INSERT ...').run(a, b)                          // { changes, lastInsertRowid }
//   await db.exec('CREATE TABLE ...; CREATE INDEX ...;')              // several statements
//   await db.transaction(async (tx) => { await tx.prepare(...).run(...) })   // all-or-nothing; use `tx`, never `db`, inside
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const remoteUrl = process.env.TURSO_DATABASE_URL || '';
export const isRemote = Boolean(remoteUrl);
const localFile = process.env.DB_FILE || path.join(__dirname, '..', 'taskme.db');
export const storageDescription = isRemote ? `hosted database (${remoteUrl.replace(/^[a-z]+:\/\//, '').split('?')[0]})` : `local file ${localFile}`;

// SQLite cannot bind undefined or booleans; turn them into NULL / 0 / 1 so callers need not care.
const bindable = (v) => (v === undefined ? null : v === true ? 1 : v === false ? 0 : v);

// ---------------------------------------------------------------------------------------------------------------
// Back-end 1: local SQLite file (node:sqlite, synchronous underneath)
// ---------------------------------------------------------------------------------------------------------------
async function createLocalDriver(file) {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    throw new Error('Local storage needs Node 22.13 or newer (node:sqlite). Upgrade Node, or set TURSO_DATABASE_URL to use the hosted database.');
  }
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const runSync = (sql, args = []) => {
    const st = raw.prepare(sql);
    const params = args.map(bindable);
    if (/^\s*(select|pragma|with)\b/i.test(sql)) return { rows: st.all(...params).map((r) => ({ ...r })), changes: 0, lastInsertRowid: undefined };
    const info = st.run(...params);
    return { rows: [], changes: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid) };
  };

  // One connection is shared by every request, and a transaction spans several awaits. So operations take turns:
  // while a transaction is open nothing else touches the connection, which keeps other requests out of it.
  let tail = Promise.resolve();
  const exclusive = (fn) => {
    const p = tail.then(fn, fn);
    tail = p.catch(() => {});
    return p;
  };

  return {
    execute: (sql, args) => exclusive(() => runSync(sql, args)),
    script: (sql) => exclusive(() => { raw.exec(sql); }),
    transaction: (fn) => exclusive(async () => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        const out = await fn({ execute: async (sql, args) => runSync(sql, args) });
        raw.exec('COMMIT');
        return out;
      } catch (e) {
        try { raw.exec('ROLLBACK'); } catch { /* nothing to roll back */ }
        throw e;
      }
    }),
    close: () => exclusive(() => { raw.close(); }),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Back-end 2: hosted SQLite (Turso / libSQL) over the network
// ---------------------------------------------------------------------------------------------------------------
async function createRemoteDriver(url, authToken) {
  const { createClient } = await import('@libsql/client');
  const client = createClient({ url, authToken: authToken || undefined });

  // Plain objects keyed by column name, numbers instead of bigint.
  const toResult = (r) => ({
    rows: r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, typeof row[i] === 'bigint' ? Number(row[i]) : row[i]]))),
    changes: r.rowsAffected ?? 0,
    lastInsertRowid: r.lastInsertRowid === undefined ? undefined : Number(r.lastInsertRowid),
  });
  const exec = (target) => async (sql, args = []) => toResult(await target.execute({ sql, args: args.map(bindable) }));

  return {
    execute: exec(client),
    script: (sql) => client.executeMultiple(sql),
    transaction: async (fn) => {
      const tx = await client.transaction('write');
      try {
        const out = await fn({ execute: exec(tx) });
        await tx.commit();
        return out;
      } catch (e) {
        try { await tx.rollback(); } catch { /* already closed */ }
        throw e;
      } finally {
        tx.close();
      }
    },
    close: async () => { client.close(); },
  };
}

const driver = isRemote
  ? await createRemoteDriver(remoteUrl, process.env.TURSO_AUTH_TOKEN)
  : await createLocalDriver(localFile);

// Statement API on top of any "execute(sql, args)" function (the database itself, or one open transaction).
const api = (execute) => ({
  prepare: (sql) => ({
    get: async (...args) => (await execute(sql, args)).rows[0],
    all: async (...args) => (await execute(sql, args)).rows,
    run: async (...args) => {
      const { changes, lastInsertRowid } = await execute(sql, args);
      return { changes, lastInsertRowid };
    },
  }),
});

const db = {
  ...api(driver.execute),
  exec: (sql) => driver.script(sql),
  transaction: (fn) => driver.transaction((tx) => fn(api(tx.execute))),
  close: () => driver.close(),
};

// ---------------------------------------------------------------------------------------------------------------
// Schema. Safe to run on every start: it only creates what is missing and never touches existing data.
// ---------------------------------------------------------------------------------------------------------------
await db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  email_reminders_enabled INTEGER NOT NULL DEFAULT 1,
  daily_summary_enabled INTEGER NOT NULL DEFAULT 0,
  daily_summary_time TEXT NOT NULL DEFAULT '08:00',
  theme TEXT NOT NULL DEFAULT 'light',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  category TEXT,
  due_at TEXT,
  reminder_at TEXT,
  repeat TEXT NOT NULL DEFAULT 'none' CHECK (repeat IN ('none','daily','weekdays','weekly')),
  reminder_sent INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);
`);

// ---- Migrations: add columns introduced after Step 1 (safe to run on every start, keeps existing data) ----
async function ensureColumn(table, column, ddl) {
  const cols = await db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
}
await ensureColumn('tasks', 'reminder_sent_at', 'TEXT');
await ensureColumn('tasks', 'reminder_attempts', 'INTEGER NOT NULL DEFAULT 0');
await ensureColumn('tasks', 'overdue_sent', 'INTEGER NOT NULL DEFAULT 0');
await ensureColumn('tasks', 'overdue_attempts', 'INTEGER NOT NULL DEFAULT 0');
await ensureColumn('users', 'last_summary_date', 'TEXT');
await ensureColumn('users', 'summary_attempts', 'INTEGER NOT NULL DEFAULT 0');
await ensureColumn('users', 'summary_attempt_day', 'TEXT');
await db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_reminder ON tasks(reminder_sent, reminder_at)');

export default db;
