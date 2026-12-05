import { X } from 'lucide-react';
import { Button, Select } from '../ui/index.js';
import { PRIORITY_OPTIONS, STATUS_OPTIONS } from '../../lib/taskUtils.js';

export const EMPTY_FILTERS = { status: '', priority: '', category: '', from: '', to: '' };

const dateClass = 'h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink transition-all hover:border-primary/60 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20';

export default function FilterBar({ filters, onChange, categories, showStatus = false, showDates = true, extra = null }) {
  const set = (k) => (e) => onChange({ ...filters, [k]: e.target.value });
  const active = Object.values(filters).some(Boolean);
  const sel = 'min-w-[9rem] flex-1 sm:flex-none';
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-3 shadow-card">
      {showStatus && (
        <Select aria-label="Filter by status" className={sel} value={filters.status} onChange={set('status')}
          options={[{ value: '', label: 'All statuses' }, ...STATUS_OPTIONS]} />
      )}
      <Select aria-label="Filter by priority" className={sel} value={filters.priority} onChange={set('priority')}
        options={[{ value: '', label: 'All priorities' }, ...PRIORITY_OPTIONS]} />
      <Select aria-label="Filter by category" className={sel} value={filters.category} onChange={set('category')}
        options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
      {showDates && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-muted">
            Due from
            <input type="date" aria-label="Due from" value={filters.from} max={filters.to || undefined} onChange={set('from')} className={`${dateClass} mt-1 block`} />
          </label>
          <label className="text-xs font-semibold text-muted">
            Due to
            <input type="date" aria-label="Due to" value={filters.to} min={filters.from || undefined} onChange={set('to')} className={`${dateClass} mt-1 block`} />
          </label>
        </div>
      )}
      {extra}
      {active && (
        <Button variant="ghost" size="sm" className="h-10" onClick={() => onChange(EMPTY_FILTERS)}>
          <X className="h-4 w-4" /> Clear filters
        </Button>
      )}
    </div>
  );
}
