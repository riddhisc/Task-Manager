
export default function ProgressRing({ done, total, size = 132 }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-5" role="img" aria-label={total ? `${done} of ${total} tasks done today, ${pct} percent` : 'No tasks due today'}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-line" />
          <circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - (total ? done / total : 0))} className="text-primary transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span data-testid="ring-percent" className="text-xl font-semibold text-ink">{pct}%</span>
        </div>
      </div>
      <div>
        <p data-testid="ring-text" className="text-base font-semibold leading-snug text-ink">
          {total ? `${done} of ${total} tasks done today` : 'No tasks due today'}
        </p>
        <p className="mt-1 text-sm text-muted">
          {!total ? 'Add one to start tracking progress.' : done === total ? 'All done. Great work!' : `${total - done} to go.`}
        </p>
      </div>
    </div>
  );
}
