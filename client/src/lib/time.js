// Timezone-aware date helpers. Everything here takes an IANA timezone (the user's profile timezone)
// so the client agrees with the server about what "today" means.

const partsCache = new Map();
function formatter(tz) {
  if (!partsCache.has(tz)) {
    partsCache.set(tz, new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }));
  }
  return partsCache.get(tz);
}

export function partsInTz(date, tz) {
  const o = {};
  for (const p of formatter(tz).formatToParts(date)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, mi: +o.minute, s: +o.second };
}

const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' of an instant in tz. */
export function dayKey(date, tz) {
  const p = partsInTz(date, tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** Whole days from key b to key a (a - b). */
export function dayDiff(a, b) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

/** Offset (ms) of tz from UTC at the given instant. */
export function tzOffsetMs(date, tz) {
  const p = partsInTz(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}

/** ISO instant -> value for <input type="datetime-local"> ('YYYY-MM-DDTHH:mm') in tz. */
export function toInputValue(iso, tz) {
  if (!iso) return '';
  const p = partsInTz(new Date(iso), tz);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

/** 'YYYY-MM-DDTHH:mm' wall-clock time in tz -> ISO instant (UTC). Returns null if empty/invalid. */
export function fromInputValue(str, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(str || '');
  if (!m) return null;
  const [Y, M, D, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(Y, M - 1, D, h, mi);
  const off1 = tzOffsetMs(new Date(guess), tz);
  let utc = guess - off1;
  const off2 = tzOffsetMs(new Date(utc), tz);
  if (off2 !== off1) utc = guess - off2; // crossed a DST boundary
  const d = new Date(utc);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** A local-time Date whose wall-clock fields equal "now" in tz. Lets chrono (which reads local fields) work in tz. */
export function wallClockNow(tz, now = new Date()) {
  const p = partsInTz(now, tz);
  return new Date(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
}

export function formatTime(date, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(date);
}

export function formatShortDate(date, tz, withYear = false) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}),
  }).format(date);
}

export function formatWeekday(date, tz) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
}

/** Monday = 1 ... Sunday = 7 */
export function isoWeekday(date, tz) {
  const w = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
  return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[w];
}

export const addMinutesISO = (iso, minutes) => new Date(new Date(iso).getTime() + minutes * 60000).toISOString();

/** "Good morning" / "Good afternoon" / "Good evening" for the hour in tz. */
export function greetingFor(tz, now = new Date()) {
  const h = partsInTz(now, tz).h;
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** "Friday, 4 December 2026" */
export function formatLongDate(date, tz) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/** Short weekday for a 'YYYY-MM-DD' key (the key is already a calendar date, so zone does not matter). */
export function weekdayOfKey(key) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${key}T12:00:00Z`));
}
