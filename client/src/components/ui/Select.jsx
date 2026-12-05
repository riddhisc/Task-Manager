import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn.js';

// options: [{ value, label }] — or pass <option> children instead.
const Select = forwardRef(function Select(
  { label, error, options, className, id, children, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id || autoId;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-sm font-semibold text-ink">{label}</label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={cn(
            'h-11 w-full appearance-none rounded-xl border bg-surface pl-3.5 pr-10 text-sm text-ink',
            'transition-all duration-200 hover:border-primary/60 cursor-pointer',
            'focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20',
            error ? 'border-danger' : 'border-line',
          )}
          {...rest}
        >
          {options
            ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
            : children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      </div>
      {error && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
});

export default Select;
