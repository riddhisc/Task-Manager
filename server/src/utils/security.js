// Input sanitising and secret checks. No dependencies, so it is easy to test.

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']); // prototype-pollution keys
// control characters (keeps \t \n \r) incl. NUL, which have no business in task text or names
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeValue(value, depth = 0) {
  if (depth > 8) return null; // absurdly nested payloads are not legitimate input
  if (typeof value === 'string') return value.replace(CONTROL_CHARS, '');
  if (Array.isArray(value)) return value.slice(0, 500).map((v) => sanitizeValue(v, depth + 1));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

// Express middleware: cleans req.body before any route sees it. (Output is escaped separately:
// React escapes on screen, and email templates escape every dynamic value.)
export function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);
  next();
}

const PLACEHOLDERS = new Set(['change-me-to-a-long-random-string', 'changeme', 'secret', 'your-secret-here']);

/** Returns { fatal, message }. A missing secret is always fatal; a weak one is fatal in production, a warning otherwise. */
export function checkJwtSecret(secret, nodeEnv) {
  if (!secret) {
    return { fatal: true, message: 'JWT_SECRET is not set. Copy server/.env.example to server/.env and set JWT_SECRET to a long random string (see README).' };
  }
  const weak = PLACEHOLDERS.has(secret) || secret.length < 16;
  if (!weak) return { fatal: false, message: '' };
  const message = 'JWT_SECRET is a placeholder or too short. Anyone who knows it can forge logins. Generate a random one (see README).';
  return { fatal: nodeEnv === 'production', message };
}
