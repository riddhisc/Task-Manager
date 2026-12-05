// Branded, responsive HTML emails (table layout + inline CSS for email clients), with a plain-text twin.
// Every dynamic value goes through esc() because task titles and descriptions are user input.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s, max = 150) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };
const trunc = (s, max) => { const t = String(s ?? '').trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };
const nl2br = (s) => esc(s).replace(/\r?\n/g, '<br>');

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const PRIORITY = {
  high: { label: 'High', color: '#be123c', bg: '#ffe4e6' },
  medium: { label: 'Medium', color: '#b45309', bg: '#fef3c7' },
  low: { label: 'Low', color: '#0369a1', bg: '#e0f2fe' },
};

export function formatWhen(iso, tz) {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(d);
  return `${date}, ${time}`;
}

const timeOnly = (iso, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const shortWhen = (iso, tz) => `${new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: 'numeric', month: 'short' }).format(new Date(iso))}, ${timeOnly(iso, tz)}`;

export function overdueBy(iso, now) {
  const mins = Math.max(1, Math.floor((now - new Date(iso)) / 60000));
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

const pill = (p) => { const c = PRIORITY[p] || PRIORITY.medium; return `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${c.bg};color:${c.color};font-size:12px;font-weight:700">${c.label} priority</span>`; };

function button(url, label) {
  return `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr>
  <td style="border-radius:12px;background-color:#4f46e5;background-image:linear-gradient(135deg,#4f46e5,#7c3aed)">
    <a href="${esc(url)}" style="display:inline-block;padding:14px 30px;color:#ffffff;font-family:${FONT};font-size:16px;font-weight:700;text-decoration:none;border-radius:12px">${esc(label)}</a>
  </td></tr></table>`;
}

function layout({ preheader, heading, subheading, body, appUrl }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(heading)}</title>
<style>@media only screen and (max-width:620px){.container{width:100%!important;border-radius:0!important}.px{padding-left:20px!important;padding-right:20px!important}.btn,.btn td,.btn a{display:block!important;width:100%!important;text-align:center!important;box-sizing:border-box}}</style>
</head>
<body style="margin:0;padding:0;background:#f1f5f9">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f1f5f9">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:16px;overflow:hidden;font-family:${FONT}">
  <tr><td class="px" style="background-color:#4f46e5;background-image:linear-gradient(135deg,#4f46e5,#7c3aed);padding:28px 32px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="width:38px;height:38px;border-radius:10px;background:rgba(255,255,255,0.22);text-align:center;color:#ffffff;font-size:22px;font-weight:700;line-height:38px">&#10003;</td>
      <td style="padding-left:12px;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.5px">TaskMe</td>
    </tr></table>
    <h1 style="margin:22px 0 0;color:#ffffff;font-size:24px;line-height:1.3;font-weight:800">${esc(heading)}</h1>
    ${subheading ? `<p style="margin:6px 0 0;color:#e0e7ff;font-size:15px">${esc(subheading)}</p>` : ''}
  </td></tr>
  <tr><td class="px" style="padding:28px 32px 32px;color:#0f172a;font-size:16px;line-height:1.55">${body}</td></tr>
  <tr><td class="px" style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:1.5">
    You are receiving this because email notifications are on in your TaskMe settings.
    <a href="${esc(`${appUrl}/settings`)}" style="color:#4f46e5">Change notification settings</a>
  </td></tr>
</table></td></tr></table></body></html>`;
}

function taskBlock(task, tz, extraRow = '') {
  const desc = task.description ? `<p style="margin:10px 0 0;color:#334155;font-size:15px">${nl2br(trunc(task.description, 400))}</p>` : '';
  const due = task.due_at ? `<p style="margin:12px 0 0;color:#0f172a;font-size:15px"><strong>Due:</strong> ${esc(formatWhen(task.due_at, tz))}</p>` : '';
  const cat = task.category ? `<p style="margin:4px 0 0;color:#475569;font-size:14px">Category: ${esc(task.category)}</p>` : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-left:6px solid #4f46e5;border-radius:12px;background:#f8fafc"><tr><td style="padding:18px 20px">
    <p style="margin:0 0 10px">${pill(task.priority)}</p>
    <p style="margin:0;font-size:19px;font-weight:800;color:#0f172a;line-height:1.35">${esc(oneLine(task.title, 200))}</p>
    ${desc}${due}${cat}${extraRow}
  </td></tr></table>`;
}

const taskText = (task, tz) => [
  `Task: ${oneLine(task.title, 200)}`,
  task.description ? `Details: ${trunc(task.description, 400)}` : null,
  `Priority: ${(PRIORITY[task.priority] || PRIORITY.medium).label}`,
  task.due_at ? `Due: ${formatWhen(task.due_at, tz)}` : null,
  task.category ? `Category: ${task.category}` : null,
].filter(Boolean).join('\n');

// ---------- 1. Reminder ----------
export function reminderEmail({ task, user, now = new Date(), appUrl }) {
  const tz = user.timezone;
  const link = `${appUrl}/today`;
  const subject = `Time to complete: ${oneLine(task.title)}`;
  const html = layout({
    appUrl, preheader: `${oneLine(task.title, 80)}${task.due_at ? ` is due ${formatWhen(task.due_at, tz)}` : ''}`,
    heading: 'Time to complete this task', subheading: `Hi ${oneLine(user.name, 60)}, here is your reminder.`,
    body: `${taskBlock(task, tz)}${button(link, 'Open TaskMe')}`,
  });
  const text = `Hi ${oneLine(user.name, 60)},\n\nThis is your reminder:\n\n${taskText(task, tz)}\n\nOpen TaskMe: ${link}\n`;
  return { subject, html, text };
}

// ---------- 2. Overdue ----------
export function overdueEmail({ task, user, now = new Date(), appUrl }) {
  const tz = user.timezone;
  const link = `${appUrl}/tasks?view=overdue`;
  const late = task.due_at ? overdueBy(task.due_at, now) : '';
  const subject = `Overdue: ${oneLine(task.title)}`;
  const extra = late ? `<p style="margin:12px 0 0;font-size:15px;font-weight:700;color:#be123c">Overdue by ${esc(late)}</p>` : '';
  const html = layout({
    appUrl, preheader: `${oneLine(task.title, 80)} is overdue${late ? ` by ${late}` : ''}`,
    heading: 'This task is overdue', subheading: `Hi ${oneLine(user.name, 60)}, this one slipped past its due time.`,
    body: `${taskBlock(task, tz, extra)}${button(link, 'View overdue tasks')}`,
  });
  const text = `Hi ${oneLine(user.name, 60)},\n\nThis task is overdue${late ? ` by ${late}` : ''}:\n\n${taskText(task, tz)}\n\nView overdue tasks: ${link}\n`;
  return { subject, html, text };
}

// ---------- 3. Daily summary ----------
const PRIORITY_ORDER = ['high', 'medium', 'low'];
const MAX_LISTED = 25;

function groupedHtml(tasks, tz, accent, showDate) {
  let shown = 0;
  let out = '';
  for (const p of PRIORITY_ORDER) {
    const items = tasks.filter((t) => t.priority === p);
    if (!items.length || shown >= MAX_LISTED) continue;
    const take = items.slice(0, MAX_LISTED - shown);
    shown += take.length;
    out += `<p style="margin:16px 0 6px">${pill(p)}</p>`;
    out += take.map((t) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #e2e8f0"><tr>
      <td style="padding:9px 0;font-size:15px;color:#0f172a"><span style="color:${accent};font-weight:700">&bull;</span>&nbsp; ${esc(oneLine(t.title, 120))}</td>
      <td align="right" style="padding:9px 0 9px 12px;font-size:13px;color:#475569;white-space:nowrap">${t.due_at ? esc(showDate ? shortWhen(t.due_at, tz) : timeOnly(t.due_at, tz)) : ''}</td></tr></table>`).join('');
  }
  const hidden = tasks.length - shown;
  if (hidden > 0) out += `<p style="margin:10px 0 0;font-size:14px;color:#475569">+ ${hidden} more in TaskMe</p>`;
  return out;
}

function groupedText(tasks, tz) {
  const lines = [];
  for (const p of PRIORITY_ORDER) {
    const items = tasks.filter((t) => t.priority === p);
    if (!items.length) continue;
    lines.push(`  ${PRIORITY[p].label} priority`);
    items.slice(0, MAX_LISTED).forEach((t) => lines.push(`   - ${oneLine(t.title, 120)}${t.due_at ? ` (${formatWhen(t.due_at, tz)})` : ''}`));
  }
  return lines.join('\n');
}

export function summaryEmail({ user, overdue, today, now = new Date(), appUrl }) {
  const tz = user.timezone;
  const dateLabel = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const link = `${appUrl}/today`;
  const total = overdue.length + today.length;
  const subject = `Your TaskMe summary for ${dateLabel}`;
  const section = (title, count, color, tasks) => (count
    ? `<h2 style="margin:26px 0 0;font-size:17px;color:${color}">${esc(title)} <span style="font-weight:600;color:#475569">(${count})</span></h2>${groupedHtml(tasks, tz, color, title === 'Overdue')}`
    : '');
  const html = layout({
    appUrl, preheader: `${total} task${total === 1 ? '' : 's'} need your attention today`,
    heading: `Good morning, ${oneLine(user.name.split(' ')[0], 40)}`, subheading: `Your plan for ${dateLabel}`,
    body: `<p style="margin:0;font-size:16px;color:#334155">You have <strong>${today.length}</strong> task${today.length === 1 ? '' : 's'} due today${overdue.length ? ` and <strong style="color:#be123c">${overdue.length}</strong> overdue` : ''}.</p>
      ${section('Overdue', overdue.length, '#be123c', overdue)}${section('Due today', today.length, '#4f46e5', today)}${button(link, 'Open today in TaskMe')}`,
  });
  const text = [`Good morning, ${oneLine(user.name.split(' ')[0], 40)}!`, `Your plan for ${dateLabel}:`, '',
    overdue.length ? `OVERDUE (${overdue.length})\n${groupedText(overdue, tz)}\n` : '',
    today.length ? `DUE TODAY (${today.length})\n${groupedText(today, tz)}\n` : '', `Open TaskMe: ${link}`].join('\n');
  return { subject, html, text };
}

// ---------- 4. Test email ----------
export function testEmail({ user, appUrl }) {
  const subject = 'TaskMe test email';
  const html = layout({
    appUrl, preheader: 'Your email settings work.', heading: 'Email is working', subheading: `Hi ${oneLine(user.name, 60)}`,
    body: `<p style="margin:0;font-size:16px;color:#334155">This is a test message from TaskMe. If you can read it, reminders and daily summaries will reach this inbox.</p>${button(appUrl, 'Open TaskMe')}`,
  });
  return { subject, html, text: `Hi ${oneLine(user.name, 60)},\n\nThis is a test message from TaskMe. Email is working.\n\n${appUrl}\n` };
}

