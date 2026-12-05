import { cn } from '../../lib/cn.js';

const SIZES = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-8 w-8' };

export default function Spinner({ size = 'md', className }) {
  return (
    <svg
      className={cn('animate-spin', SIZES[size], className)}
      viewBox="0 0 24 24" fill="none" role="status" aria-label="Loading"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PageSpinner({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-app text-primary">
      <Spinner size="lg" />
      <p className="text-sm font-medium text-muted">{label}</p>
    </div>
  );
}
