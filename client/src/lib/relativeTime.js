import { formatShortDate } from './time.js';

/** "just now", "5 min ago", "3 hours ago", "Yesterday", "2 days ago", then a date. */
export function timeAgo(date, now = new Date(), tz = 'UTC') {
  const secs = Math.floor((now - date) / 1000);
  if (secs < 45) return 'just now';
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return formatShortDate(date, tz, now.getFullYear() !== date.getFullYear());
}
