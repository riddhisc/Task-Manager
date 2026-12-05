import * as chrono from 'chrono-node';
import { fromInputValue, wallClockNow } from './time.js';

const pad = (n) => String(n).padStart(2, '0');

// "high priority", "priority low", "urgent", "asap", "!high"
const PRIORITY_RE = /(?:^|\s)(?:(high|medium|low)\s+priority|priority\s*[:\-]?\s*(high|medium|low)|(urgent|asap)|!(high|medium|low))(?=\s|$|[.,;!?])/i;
// "every day", "daily", "every weekday", "weekdays", "every week", "weekly"
const REPEAT_RE = /(?:^|\s)(every\s+week\s*days?|every\s+weekday|weekdays|every\s+day|daily|every\s+week|weekly)(?=\s|$|[.,;!?])/i;
const TAG_RE = /(?:^|\s)#([\p{L}\p{N}_-]{1,50})/u;

function cut(text, match) {
  return (text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length)).replace(/\s+/g, ' ').trim();
}

function repeatOf(word) {
  const w = word.toLowerCase().replace(/\s+/g, '');
  if (w.includes('weekday')) return 'weekdays';
  if (w === 'everyday' || w === 'daily') return 'daily';
  return 'weekly';
}

/** Today at 6 PM in tz (or 11:59 PM if 6 PM has already passed). */
export function eveningToday(tz, now = new Date()) {
  const r = wallClockNow(tz, now);
  const day = `${r.getFullYear()}-${pad(r.getMonth() + 1)}-${pad(r.getDate())}`;
  const iso = fromInputValue(`${day}T18:00`, tz);
  return iso && new Date(iso) < now ? fromInputValue(`${day}T23:59`, tz) : iso;
}

/**
 * Turns "Pay electricity bill tomorrow 6pm high priority #bills" into a task draft.
 * `lib` is injectable so the logic can be tested without chrono's own behaviour.
 */
export function parseQuickAdd(input, tz, { now = new Date(), lib = chrono } = {}) {
  let text = (input || '').replace(/\s+/g, ' ').trim();
  const draft = { title: '', priority: null, category: null, repeat: 'none', due_at: null, dateText: null, timeAssumed: false };
  if (!text) return draft;

  let m = PRIORITY_RE.exec(text);
  if (m) {
    const v = (m[1] || m[2] || m[4] || 'high').toLowerCase();
    draft.priority = v === 'urgent' || v === 'asap' ? 'high' : v;
    text = cut(text, m);
  }
  m = REPEAT_RE.exec(text);
  if (m) { draft.repeat = repeatOf(m[1]); text = cut(text, m); }
  m = TAG_RE.exec(text);
  if (m) { draft.category = m[1].replace(/[_-]+/g, ' '); text = cut(text, m); }

  // Dates: chrono reads the *local* clock fields, so give it a reference whose local fields equal "now" in tz,
  // and read the parsed fields back as wall-clock time in tz.
  const ref = wallClockNow(tz, now);
  const results = lib.parse(text, ref, { forwardDate: true });
  const hit = results.find((r) => r.start && r.start.isCertain && (r.start.isCertain('day') || r.start.isCertain('weekday') || r.start.isCertain('hour') || r.start.isCertain('month')));
  if (hit) {
    const s = hit.start;
    const timeKnown = s.isCertain('hour');
    const Y = s.get('year'); const M = s.get('month'); const D = s.get('day');
    let h = timeKnown ? s.get('hour') : 18;
    let mi = timeKnown ? (s.get('minute') || 0) : 0;
    let iso = fromInputValue(`${Y}-${pad(M)}-${pad(D)}T${pad(h)}:${pad(mi)}`, tz);
    if (!timeKnown && iso && new Date(iso) < now) { // "today" after 6 PM: end of day instead of a time already past
      iso = fromInputValue(`${Y}-${pad(M)}-${pad(D)}T23:59`, tz);
    }
    draft.due_at = iso;
    draft.timeAssumed = !timeKnown;
    draft.dateText = hit.text;
    text = (text.slice(0, hit.index) + ' ' + text.slice(hit.index + hit.text.length)).replace(/\s+/g, ' ').trim();
  }

  // Repeating tasks need a due date: default to this evening.
  if (draft.repeat !== 'none' && !draft.due_at) {
    draft.due_at = eveningToday(tz, now);
    draft.timeAssumed = true;
  }

  // Tidy leftovers like "Pay bill on" / "Call mom at"
  draft.title = text.replace(/\s+(?:on|at|by|due|for|from|until|before|in)\s*$/i, '').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
  return draft;
}
