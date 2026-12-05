import { Check } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export default function Logo({ className, light = false }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl shadow-glow',
        light ? 'bg-white/20 ring-1 ring-white/40 backdrop-blur' : 'bg-brand',
      )}>
        <Check aria-hidden className="h-6 w-6 text-white" strokeWidth={3.2} />
      </span>
      <span className={cn('text-2xl font-extrabold tracking-tight', light ? 'text-white' : 'text-ink')}>
        Task<span className={light ? 'text-violet-200' : 'text-brand'}>Me</span>
      </span>
    </div>
  );
}
