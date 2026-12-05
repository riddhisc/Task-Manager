import { Plus } from 'lucide-react';
import { Button } from '../ui/index.js';

export default function PageHeader({ item, subtitle, onNew, actions }) {
  const Icon = item.icon;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-glow">
        <Icon aria-hidden className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{item.label}</h1>
        <p className="text-sm text-muted">{subtitle || item.desc}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {onNew && <Button onClick={onNew}><Plus className="h-4 w-4" /> New task</Button>}
      </div>
    </div>
  );
}
