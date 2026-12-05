export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const STATUSES = ['todo', 'in_progress', 'done'];
export const PRIORITIES = ['high', 'medium', 'low'];
export const REPEATS = ['none', 'daily', 'weekdays', 'weekly'];
export const THEMES = ['light', 'dark'];

const ISO_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

// Returns a normalized UTC ISO string, or null for empty. Throws 400 if invalid.
export function parseDate(value, field) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !ISO_RE.test(value)) {
    throw new HttpError(400, `${field} must be an ISO 8601 date string (e.g. 2026-12-31T18:00:00Z)`);
  }
  const d = new Date(value.replace(' ', 'T'));
  if (isNaN(d.getTime())) throw new HttpError(400, `${field} is not a valid date`);
  return d.toISOString();
}

export function oneOf(value, list, field) {
  if (!list.includes(value)) throw new HttpError(400, `${field} must be one of: ${list.join(', ')}`);
  return value;
}

export function str(value, field, { min = 0, max = 255, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `${field} is required`);
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be a string`);
  const v = value.trim();
  if (required && !v) throw new HttpError(400, `${field} is required`);
  if (v.length < min) throw new HttpError(400, `${field} must be at least ${min} characters`);
  if (v.length > max) throw new HttpError(400, `${field} must be at most ${max} characters`);
  return v;
}

export function bool01(value, field) {
  if (value === true || value === 1 || value === '1') return 1;
  if (value === false || value === 0 || value === '0') return 0;
  throw new HttpError(400, `${field} must be a boolean`);
}

export function intId(value, field = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${field} must be a positive integer`);
  return n;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
