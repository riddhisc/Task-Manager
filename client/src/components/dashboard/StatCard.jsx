import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/cn.js';

// `tone` is a pair of classes for the small icon tile, e.g. 'bg-success/10 text-success'.
export function StatCard({ to, label, value, icon: Icon, tone, hint }) {
  return (
    <Link
      to={to}
      aria-label={`${label}: ${value}. View ${label.toLowerCase()}`}
      className="group block rounded-xl border border-line bg-surface p-4 shadow-card transition-colors duration-150 hover:border-primary/50"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', tone)}>
          <Icon aria-hidden className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p data-testid={`stat-${label}`} className="mt-2 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className="mt-2 flex items-center gap-1 text-xs font-medium text-muted group-hover:text-primary">
        {hint || 'View tasks'} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
      </p>
    </Link>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-line bg-surface p-4 shadow-card" aria-busy="true" aria-label="Loading statistic">
      <div className="flex justify-between"><div className="h-4 w-24 rounded bg-line" /><div className="h-8 w-8 rounded-lg bg-line" /></div>
      <div className="mt-3 h-8 w-16 rounded bg-line" />
      <div className="mt-3 h-3 w-20 rounded bg-line" />
    </div>
  );
}
