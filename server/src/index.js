import { PORT, CLIENT_URL } from './config.js';
import app from './app.js';
import { logEmailStatus } from './services/email.js';
import { startScheduler } from './services/scheduler.js';
import { isDemo, isDemoAccountEnabled } from './utils/demo.js';
import { seedDemoIfMissing } from './seedDemo.js';
import { isRemote, storageDescription } from './db.js';

// A bug in one request or one email must never take the whole server down.
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
process.on('uncaughtException', (err) => { console.error('[uncaughtException]', err); process.exit(1); });

console.log(`Storage: ${storageDescription}`);
if (process.env.NODE_ENV === 'production' && !isRemote) {
  console.warn('⚠  No TURSO_DATABASE_URL is set, so accounts and tasks are stored on this server\'s local disk. Most hosts (Render free tier included)\n   wipe that disk on every restart or deploy and ALL USERS WOULD BE LOST. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (see README).');
}

// The shared demo account (for visitors who do not want to sign up) is created once if it is missing.
// It is never reset or touched when it already exists, so real users' data is never affected.
if (isDemoAccountEnabled()) {
  try { await seedDemoIfMissing(); } catch (e) { console.error('Could not create the demo data:', e); }
}

const server = app.listen(PORT, () => {
  console.log(`TaskMe server running on http://localhost:${PORT} (client: ${CLIENT_URL})`);
  if (isDemo()) console.log('DEMO MODE: demo account auto-created, real email disabled, password changes disabled.');
  else logEmailStatus();
  startScheduler();
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Close the other program or change PORT in server/.env.`);
  else console.error(err);
  process.exit(1);
});
