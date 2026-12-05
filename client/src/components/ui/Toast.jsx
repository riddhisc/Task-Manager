import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const TYPES = {
  success: { icon: CheckCircle2, bar: 'bg-success', color: 'text-success' },
  error: { icon: AlertCircle, bar: 'bg-danger', color: 'text-danger' },
  info: { icon: Info, bar: 'bg-info', color: 'text-info' },
  warning: { icon: AlertTriangle, bar: 'bg-warning', color: 'text-warning' },
};

export function ToastContainer({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-3 px-4 sm:inset-x-auto sm:right-4 sm:items-end"
    >
      {toasts.map((t) => {
        const cfg = TYPES[t.type] || TYPES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto relative flex w-full max-w-sm animate-slide-in-right items-start gap-3 overflow-hidden rounded-xl border border-line bg-surface py-3.5 pl-5 pr-3 shadow-pop"
          >
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1.5', cfg.bar)} />
            <Icon aria-hidden className={cn('mt-0.5 h-5 w-5 shrink-0', cfg.color)} />
            <p className="flex-1 text-sm font-medium text-ink">{t.message}</p>
            <button
              type="button" onClick={() => onDismiss(t.id)} aria-label="Dismiss"
              className="rounded-md p-1 text-muted transition-colors hover:bg-primary/10 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
