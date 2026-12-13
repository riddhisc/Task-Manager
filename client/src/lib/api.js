// Small fetch wrapper: base URL, JSON, JWT header, and 401 handling.
const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'taskme-token';

// Token lives in memory (fast, no storage reads) and is mirrored to localStorage
// so a page refresh keeps the session.
let token = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch { /* storage unavailable */ }

let onUnauthorized = () => {};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const getToken = () => token;

export function setToken(value) {
  token = value || null;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable */ }
}

// AuthContext registers a callback that runs when any authenticated call returns 401.
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// A free host puts an idle server to sleep and needs up to a minute to wake it. While it boots, the host's gateway answers
// 502/503/504 (the app never saw the request, so repeating it is safe) or the connection drops. We retry quietly in the
// background instead of showing the visitor an error. Network drops are only retried for GET, which cannot double-submit.
const WAKE_RETRY_DELAYS_MS = [1500, 2500, 4000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(method, path, body, { skipAuthRedirect = false } = {}) {
  let res;
  for (let attempt = 0; ; attempt++) {
    const canRetry = attempt < WAKE_RETRY_DELAYS_MS.length;
    try {
      res = await fetch(`${BASE}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      if (canRetry && method === 'GET') { await sleep(WAKE_RETRY_DELAYS_MS[attempt]); continue; }
      throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
    }
    if ([502, 503, 504].includes(res.status) && canRetry) { await sleep(WAKE_RETRY_DELAYS_MS[attempt]); continue; }
    break;
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON body */ }

  if (!res.ok) {
    if (res.status === 401 && !skipAuthRedirect) {
      setToken(null);
      onUnauthorized();
    }
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, undefined, opts),
  post: (path, body, opts) => request('POST', path, body ?? {}, opts),
  put: (path, body, opts) => request('PUT', path, body ?? {}, opts),
  patch: (path, body, opts) => request('PATCH', path, body ?? {}, opts),
  delete: (path, opts) => request('DELETE', path, undefined, opts),
};
