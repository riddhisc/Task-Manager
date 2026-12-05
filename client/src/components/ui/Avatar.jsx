import { cn } from '../../lib/cn.js';

const GRADIENTS = [
  'from-indigo-600 to-violet-600',
  'from-violet-600 to-fuchsia-600',
  'from-sky-600 to-indigo-600',
  'from-emerald-600 to-sky-600',
  'from-rose-600 to-violet-600',
  'from-amber-600 to-rose-600',
];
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
        'inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm',
        GRADIENTS[hash(name) % GRADIENTS.length], SIZES[size], className,
      )}
    >
      {initials(name)}
    </span>
  );
}
