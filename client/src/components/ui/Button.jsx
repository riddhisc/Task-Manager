import { forwardRef } from 'react';
import { cn } from '../../lib/cn.js';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary:
    'bg-brand text-white shadow-glow hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:brightness-95',
  secondary:
    'bg-surface text-ink border border-line shadow-sm hover:border-primary hover:text-primary hover:-translate-y-0.5',
  ghost: 'text-ink hover:bg-primary/10 hover:text-primary',
  danger:
    'bg-danger text-white shadow-sm hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 dark:text-slate-950',
  success: 'bg-success text-white shadow-sm hover:brightness-110 hover:-translate-y-0.5 dark:text-slate-950',
};

const SIZES = {
  sm: 'h-8 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl',
};

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled = false, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold transition-all duration-200',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:brightness-100',
        VARIANTS[variant], SIZES[size], className,
      )}
      {...rest}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
});

export default Button;
