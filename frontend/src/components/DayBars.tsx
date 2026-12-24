import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDay, WEEKDAYS_SHORT, weekdayOf } from '../utils/date';
import type { DaySummary } from '../utils/stats';

interface Props {
  days: DaySummary[];
  mode: 'week' | 'month';
  label: string;
}

const tick = { fill: 'var(--sub)', fontSize: 12 };

export default function DayBars({ days, mode, label }: Props) {
  return (
    <div className="h-44" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={tick}
            interval={0}
            tickFormatter={(d: string) => (mode === 'week' ? WEEKDAYS_SHORT[weekdayOf(d) - 1] : [1, 8, 15, 22, 29].includes(+d.slice(8)) ? String(+d.slice(8)) : '')}
          />
          <YAxis domain={[0, 100]} ticks={[0, 50, 100]} axisLine={false} tickLine={false} tick={tick} width={42} tickFormatter={(v: number) => `${v}%`} />
          <Tooltip cursor={{ fill: 'var(--elevated)' }} isAnimationActive={false} content={DayTooltip} />
          <Bar dataKey="percent" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={mode === 'week' ? 22 : 7} animationDuration={450} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: DaySummary }[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="rounded-xl border border-line bg-elevated px-3 py-2 text-[13px]">
      <p className="font-semibold tabular-nums">{d.percent}%</p>
      <p className="text-sub tabular-nums">
        {formatDay(d.date)} · {d.done} / {d.total}
      </p>
    </div>
  );
}
