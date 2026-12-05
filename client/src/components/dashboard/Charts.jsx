import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useChartColors } from './chartColors.js';

function tipStyle(c) {
  return {
    contentStyle: { background: c.tipBg, color: c.tipText, border: `1px solid ${c.tipBorder}`, borderRadius: 12, fontWeight: 600, boxShadow: '0 10px 30px rgba(0,0,0,.2)' },
    itemStyle: { color: c.tipText },
    labelStyle: { color: c.tipText, fontWeight: 700 },
    cursor: { fill: 'rgba(129,140,248,0.12)' },
  };
}

export function PriorityDonut({ data, total }) {
  const c = useChartColors();
  const shown = data.filter((d) => d.value > 0);
  return (
    <div>
      <div className="relative h-52" data-testid="chart-priority">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="90%" paddingAngle={shown.length > 1 ? 3 : 0} stroke="none">
              {data.map((d) => <Cell key={d.key} fill={c[d.key]} />)}
            </Pie>
            <Tooltip {...tipStyle(c)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-ink">{total}</span>
          <span className="text-xs font-semibold text-muted">tasks</span>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1.5">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: c[d.key] }} />
            {d.name}: <span data-testid={`priority-${d.key}`}>{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CompletedArea({ data }) {
  const c = useChartColors();
  return (
    <div className="h-60" data-testid="chart-completed">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="completedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={c.primary} stopOpacity={0.45} />
              <stop offset="95%" stopColor={c.primary} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
          <XAxis dataKey="label" tick={{ fill: c.text, fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: c.text, fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} width={40} />
          <Tooltip {...tipStyle(c)} />
          <Area type="monotone" dataKey="count" name="Completed" stroke={c.primary} strokeWidth={3} fill="url(#completedFill)" dot={{ r: 4, fill: c.primary, strokeWidth: 0 }} activeDot={{ r: 6 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusBars({ data }) {
  const c = useChartColors();
  return (
    <div className="h-52" data-testid="chart-status">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
          <XAxis dataKey="name" tick={{ fill: c.text, fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: c.text, fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} width={40} />
          <Tooltip {...tipStyle(c)} />
          <Bar dataKey="value" name="Tasks" radius={[8, 8, 0, 0]} maxBarSize={56}>
            {data.map((d) => <Cell key={d.key} fill={c[d.key]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartSkeleton({ height = 'h-52' }) {
  return <div className={`${height} animate-pulse rounded-xl bg-line/60`} aria-busy="true" aria-label="Loading chart" />;
}
