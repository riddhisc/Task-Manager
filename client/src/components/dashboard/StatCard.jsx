import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export function StatCard({ to, label, value, icon: Icon, gradient, hint }) {
  return (
    <Link
      to={to}
      aria-label={`${label}: ${value}. View ${label.toLowerCase()}`}
      className="group relative block overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-pop"
    >
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', gradient)} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">{label}</p>
          <p data-testid={`stat-${label}`} className="mt-1 text-4xl font-extrabold tracking-tight text-ink">{value}</p>
        </div>
        <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md transition-transform duration-200 group-hover:scale-110', gradient)}>
          <Icon aria-hidden className="h-6 w-6" />
        </span>
      </div>
      <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-primary">
        {hint || 'View tasks'} <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
      </p>
    </Link>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-line bg-surface p-5 shadow-card" aria-busy="true" aria-label="Loading statistic">
      <div className="flex justify-between"><div className="space-y-3"><div className="h-4 w-24 rounded bg-line" /><div className="h-9 w-16 rounded bg-line" /></div><div className="h-12 w-12 rounded-xl bg-line" /></div>
      <div className="mt-4 h-3 w-20 rounded bg-line" />
    </div>
  );
}
