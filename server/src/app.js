import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { sanitizeInput } from './utils/security.js';
import { CLIENT_URL } from './config.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import statsRoutes from './routes/stats.js';
import notificationRoutes from './routes/notifications.js';
import userRoutes from './routes/user.js';

const app = express();

// Security headers (also removes X-Powered-By). The API is called from a different origin (the Vite client),
// so resources must be allowed cross-origin; CORS below still restricts which origin may read responses.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(sanitizeInput); // strips control characters and prototype-pollution keys from request bodies

// Rate limits (per IP). Counted in memory, so they reset when the server restarts.
const limit = (max, windowMs, message, extra = {}) => rateLimit({
  windowMs, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, ...extra,
  handler: (_req, res) => res.status(429).json({ error: message }),
});
const wait = 'Please wait a few minutes and try again.';
// Only FAILED attempts count against login / password change, so normal use never locks anyone out but guessing does.
app.use('/api/auth/login', limit(20, 15 * 60 * 1000, `Too many failed login attempts. ${wait}`, { skipSuccessfulRequests: true }));
app.use('/api/user/password', limit(10, 15 * 60 * 1000, `Too many password attempts. ${wait}`, { skipSuccessfulRequests: true }));
app.use('/api/auth/signup', limit(10, 60 * 60 * 1000, `Too many accounts created from this address. ${wait}`));
app.use('/api/user/test-email', limit(5, 10 * 60 * 1000, `Too many test emails. ${wait}`));
app.use('/api', limit(1000, 15 * 60 * 1000, 'Too many requests. Please slow down.'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/user', userRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Route not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(`[error] ${_req.method} ${_req.originalUrl}`, err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
