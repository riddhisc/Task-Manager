import { Check } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export default function Logo({ className, light = false }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg',
        light ? 'bg-white/15 ring-1 ring-white/30' : 'bg-brand',
      )}>
        <Check aria-hidden className="h-5 w-5 text-white" strokeWidth={3} />
      </span>
      <span className={cn('text-lg font-semibold tracking-tight', light ? 'text-white' : 'text-ink')}>TaskMe</span>
    </div>
  );
}
