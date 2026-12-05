// Timezone-aware helpers (no external deps).
export function isValidTimezone(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

export function localParts(date, tz) { return partsIn(date, tz); }

function partsIn(date, tz) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const o = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, mi: +o.minute, s: +o.second };
}

function offsetMs(date, tz) {
  const p = partsIn(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}

// Start (inclusive) and end (exclusive) of "today" in tz, as UTC ISO strings.
export function dayBounds(tz, now = new Date()) {
  const p = partsIn(now, tz);
  const off = offsetMs(now, tz);
  const start = Date.UTC(p.y, p.m - 1, p.d) - off;
  return { start: new Date(start).toISOString(), end: new Date(start + 86400000).toISOString() };
}

export function dateKey(date, tz) {
  const p = partsIn(date, tz);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

function weekdayIn(date, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
}

// Milliseconds to add to `from` to reach the next occurrence.
export function nextDelta(from, repeat, tz) {
  const DAY = 86400000;
  if (repeat === 'daily') return DAY;
  if (repeat === 'weekly') return 7 * DAY;
  if (repeat === 'weekdays') {
    let d = 1;
    while (['Sat', 'Sun'].includes(weekdayIn(new Date(from.getTime() + d * DAY), tz))) d++;
    return d * DAY;
  }
  return 0;
}
