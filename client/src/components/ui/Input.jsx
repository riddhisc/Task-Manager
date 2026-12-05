import { forwardRef, useId } from 'react';
import { cn } from '../../lib/cn.js';

// `icon` renders inside the field on the left; `rightSlot` on the right (e.g. a show/hide button).
const Input = forwardRef(function Input(
  { label, error, hint, icon: Icon, rightSlot, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  const describedBy = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-11 w-full rounded-xl border bg-surface text-sm text-ink placeholder:text-muted/70',
            'transition-all duration-200 hover:border-primary/60',
            'focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20',
            Icon ? 'pl-10' : 'pl-3.5',
            rightSlot ? 'pr-11' : 'pr-3.5',
            error ? 'border-danger focus:border-danger focus:ring-danger/20' : 'border-line',
          )}
          {...rest}
        />
        {rightSlot && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</div>}
      </div>
      {error ? (
        <p id={`${inputId}-err`} role="alert" className="mt-1.5 text-sm font-medium text-danger">{error}</p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

export default Input;
