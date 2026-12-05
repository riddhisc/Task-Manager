import { PORT, CLIENT_URL } from './config.js';
import app from './app.js';
import { logEmailStatus } from './services/email.js';
import { startScheduler } from './services/scheduler.js';

// A bug in one request or one email must never take the whole server down.
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
process.on('uncaughtException', (err) => { console.error('[uncaughtException]', err); process.exit(1); });

const server = app.listen(PORT, () => {
  console.log(`TaskMe server running on http://localhost:${PORT} (client: ${CLIENT_URL})`);
  logEmailStatus();
  startScheduler();
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Close the other program or change PORT in server/.env.`);
  else console.error(err);
  process.exit(1);
});
