import { cn } from '../../lib/cn.js';

export default function Card({ hover = false, padded = true, className, children, ...rest }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-line bg-surface shadow-card transition-all duration-200',
        padded && 'p-5 sm:p-6',
        hover && 'hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
