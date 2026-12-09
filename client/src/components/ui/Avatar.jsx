import { cn } from '../../lib/cn.js';

const COLORS = ['bg-blue-600', 'bg-slate-600', 'bg-teal-700', 'bg-indigo-700', 'bg-emerald-700', 'bg-sky-700'];
const SIZES = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function hash(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export default function Avatar({ name, size = 'md', className }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white',
        COLORS[hash(name) % COLORS.length], SIZES[size], className,
      )}
    >
      {initials(name)}
    </span>
  );
}
