import nodemailer from 'nodemailer';

export const NOT_CONFIGURED_MESSAGE =
  'Email is not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM to server/.env and restart the server. ' +
  'For Gmail use smtp.gmail.com, port 587 and an App Password (see the README).';

export class EmailNotConfiguredError extends Error {
  constructor() { super(NOT_CONFIGURED_MESSAGE); this.name = 'EmailNotConfiguredError'; this.code = 'EMAIL_NOT_CONFIGURED'; }
}

// Settings are read on every call (not at import time) so edits to the environment and tests take effect.
export function emailConfig(env = process.env) {
  const port = Number(env.SMTP_PORT) || 587;
  return {
    host: (env.SMTP_HOST || '').trim(),
    port,
    secure: port === 465, // 465 = implicit TLS; 587 = STARTTLS (upgraded below)
    user: (env.SMTP_USER || '').trim(),
    pass: env.SMTP_PASS || '',
    from: (env.EMAIL_FROM || '').trim() || (env.SMTP_USER || '').trim(),
  };
}

// Values copied from .env.example that the user has not replaced yet. Treated as "not configured", otherwise the
// server would try to log in to Gmail as "your-email@gmail.com" and every reminder would fail.
const PLACEHOLDER = /^(your[-_ ]|change[-_ ]?me)|your-email@|app-password/i;

export const hasPlaceholderSettings = (env = process.env) => {
  const c = emailConfig(env);
  return PLACEHOLDER.test(c.user) || PLACEHOLDER.test(c.pass);
};

export const isEmailConfigured = (env = process.env) => {
  if (env.DEMO_MODE === 'true') return false; // a public demo must never send real email
  const c = emailConfig(env);
  return !!(c.host && c.user && c.pass) && !hasPlaceholderSettings(env);
};

export const appUrl = (env = process.env) => (env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

let cached = { key: null, transport: null };
function getTransport(cfg) {
  const key = JSON.stringify([cfg.host, cfg.port, cfg.user, cfg.pass]);
  if (cached.key !== key) {
    cached = {
      key,
      transport: nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        requireTLS: !cfg.secure, // never send credentials over an unencrypted connection
        auth: { user: cfg.user, pass: cfg.pass },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      }),
    };
  }
  return cached.transport;
}

/**
 * Sends one email. With SMTP configured it really sends (and throws on failure).
 * Without SMTP it logs exactly what WOULD have been sent and returns { sent: false, dryRun: true },
 * unless { strict: true } (used by the Settings test button), which throws EmailNotConfiguredError.
 */
export async function sendEmail({ to, subject, html, text }, { strict = false, log = console } = {}) {
  const cfg = emailConfig();
  if (!isEmailConfigured()) {
    if (strict) throw new EmailNotConfiguredError();
    log.log(`[email] DRY RUN (SMTP not configured). Would send to <${to}>: "${subject}"`);
    if (text) log.log(text.split('\n').map((l) => `[email]   | ${l}`).join('\n'));
    return { sent: false, dryRun: true };
  }
  const info = await getTransport(cfg).sendMail({ from: cfg.from, to, subject, html, text });
  return { sent: true, messageId: info?.messageId };
}

/** Turns an SMTP/network error into something a person can act on. */
export function describeEmailError(err, cfg = emailConfig()) {
  const code = err?.code || '';
  const gmail = /gmail|googlemail/i.test(cfg.host);
  if (code === 'EAUTH' || err?.responseCode === 535 || err?.responseCode === 534) {
    return gmail
      ? 'Gmail rejected the login. Use a 16-character App Password (not your normal Gmail password) and make sure 2-Step Verification is on. See the README.'
      : 'The SMTP server rejected the username or password. Check SMTP_USER and SMTP_PASS in server/.env.';
  }
  if (['ECONNECTION', 'ESOCKET', 'ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS', 'ECONNRESET'].includes(code)) {
    return `Could not connect to the mail server (${cfg.host || 'no host set'}:${cfg.port}). Check SMTP_HOST and SMTP_PORT, your internet connection, and that a firewall is not blocking the port.`;
  }
  if (code === 'EENVELOPE') return 'The mail server rejected the recipient address.';
  if (code === 'EMESSAGE' || err?.responseCode >= 500) return `The mail server refused the message: ${err.message}`;
  return `Could not send the email: ${err?.message || 'unknown error'}`;
}

/** Startup report: warns clearly when email is off, otherwise verifies the SMTP login in the background. */
export function logEmailStatus(log = console) {
  const cfg = emailConfig();
  if (!isEmailConfigured()) {
    log.warn(hasPlaceholderSettings()
      ? '⚠  Email is NOT configured: SMTP_USER / SMTP_PASS in server/.env still contain the example values.'
      : '⚠  Email is NOT configured (SMTP_HOST / SMTP_USER / SMTP_PASS missing in server/.env).');
    log.warn('   Reminders and summaries will still create in-app notifications, and the emails that would be sent');
    log.warn('   are printed in this console ("DRY RUN"). Set up SMTP to send real emails (see README).');
    return Promise.resolve(false);
  }
  log.log(`Email enabled: ${cfg.host}:${cfg.port} as ${cfg.user}`);
  return getTransport(cfg).verify()
    .then(() => { log.log('Email: SMTP login verified.'); return true; })
    .catch((e) => { log.error(`⚠  Email: SMTP check failed. ${describeEmailError(e, cfg)}`); return false; });
}
