import { Plus } from 'lucide-react';
import { Button } from '../ui/index.js';

export default function PageHeader({ item, subtitle, onNew, actions }) {
  const Icon = item.icon;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon aria-hidden className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{item.label}</h1>
        <p className="text-sm text-muted">{subtitle || item.desc}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {onNew && <Button onClick={onNew}><Plus className="h-4 w-4" /> New task</Button>}
      </div>
    </div>
  );
}
