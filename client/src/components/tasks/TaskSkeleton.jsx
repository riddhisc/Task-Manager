export function TaskSkeletonList({ count = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex animate-pulse items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <div className="mt-0.5 h-6 w-6 shrink-0 rounded-full bg-line" />
          <div className="flex-1 space-y-3">
            <div className="h-4 rounded bg-line" style={{ width: `${55 + ((i * 13) % 35)}%` }} />
            <div className="flex gap-2"><div className="h-5 w-16 rounded-full bg-line" /><div className="h-5 w-20 rounded-full bg-line" /><div className="h-5 w-24 rounded-full bg-line" /></div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function KanbanSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3" aria-busy="true" aria-label="Loading board">
      {[0, 1, 2].map((c) => (
        <div key={c} className="animate-pulse rounded-2xl border border-line bg-surface-2/60 p-3">
          <div className="mb-3 h-5 w-28 rounded bg-line" />
          <div className="space-y-3">{Array.from({ length: 3 - (c % 2) }, (_, i) => <div key={i} className="h-24 rounded-xl bg-line/70" />)}</div>
        </div>
      ))}
    </div>
  );
}
