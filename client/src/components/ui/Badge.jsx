import { cn } from '../../lib/cn.js';

const TONES = {
  success: 'bg-success/15 text-success border-success/40',
  warning: 'bg-warning/15 text-warning border-warning/40',
  danger: 'bg-danger/15 text-danger border-danger/40',
  info: 'bg-info/15 text-info border-info/40',
  primary: 'bg-primary/15 text-primary border-primary/40',
  neutral: 'bg-ink/10 text-ink border-line',
};

const STATUS = {
  todo: { tone: 'info', label: 'To Do' },
  in_progress: { tone: 'warning', label: 'In Progress' },
  done: { tone: 'success', label: 'Done' },
};

const PRIORITY = {
  high: { tone: 'danger', label: 'High' },
  medium: { tone: 'warning', label: 'Medium' },
  low: { tone: 'neutral', label: 'Low' },
};

// variant: a tone name, or use <StatusBadge/> / <PriorityBadge/> below.
export default function Badge({ tone = 'neutral', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        TONES[tone] || TONES.neutral, className,
      )}
    >
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }) {
  const s = STATUS[status] || { tone: 'neutral', label: status };
  return <Badge tone={s.tone} dot className={className}>{s.label}</Badge>;
}

export function PriorityBadge({ priority, className }) {
  const p = PRIORITY[priority] || { tone: 'neutral', label: priority };
  return <Badge tone={p.tone} className={className}>{p.label}</Badge>;
}

export function OverdueBadge({ className }) {
  return <Badge tone="danger" dot className={className}>Overdue</Badge>;
}
