import { forwardRef, useId } from 'react';
import { cn } from '../../lib/cn.js';

const Textarea = forwardRef(function Textarea({ label, error, hint, className, id, rows = 3, ...rest }, ref) {
  const autoId = useId();
  const tid = id || autoId;
  return (
    <div className={className}>
      {label && <label htmlFor={tid} className="mb-1.5 block text-sm font-semibold text-ink">{label}</label>}
      <textarea
        ref={ref} id={tid} rows={rows} aria-invalid={error ? true : undefined}
        className={cn(
          'w-full resize-y rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70',
          'transition-all duration-200 hover:border-primary/60 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20',
          error ? 'border-danger' : 'border-line',
        )}
        {...rest}
      />
      {error ? <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{error}</p>
        : hint ? <p className="mt-1.5 text-sm text-muted">{hint}</p> : null}
    </div>
  );
});
export default Textarea;
