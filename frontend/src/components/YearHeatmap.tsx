import { useEffect, useMemo, useRef, useState } from 'react';
import type { DateKey } from '../types';
import { capitalize, diffDays, formatFull, MONTHS, range, weekdayOf } from '../utils/date';
import { summaryFor, type DaySummary, type Overview } from '../utils/stats';

const CELL = 13;
const STEP = CELL + 3;

const level = (d: DaySummary) => (d.done === 0 ? 0 : d.percent < 40 ? 1 : d.percent < 70 ? 2 : d.percent < 100 ? 3 : 4);

export function YearHeatmap({ year, stats, today }: { year: number; stats: Overview; today: DateKey }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<DateKey | null>(null);
  const first = `${year}-01-01`;
  const offset = weekdayOf(first) - 1;
  const days = useMemo(() => range(first, diffDays(first, `${year + 1}-01-01`)), [first, year]);
  const place = (i: number) => ({ x: Math.floor((i + offset) / 7) * STEP, y: ((i + offset) % 7) * STEP + 18 });
  const width = place(days.length - 1).x + CELL;

  useEffect(() => {
    setPicked(null);
    const el = scroller.current!;
    const i = diffDays(first, today);
    el.scrollLeft = i < days.length ? Math.floor((i + offset) / 7) * STEP - el.clientWidth + 48 : 0;
  }, [first, today, days.length, offset]);

  const info = picked && summaryFor(stats, picked);
  return (
    <div>
      <div ref={scroller} className="no-scrollbar -mx-5 overflow-x-auto overscroll-x-contain px-5">
        <svg
          width={width}
          height={STEP * 7 + 18}
          role="img"
          aria-label={`${year}-yil faolligi`}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const i = Math.floor((e.clientX - box.left) / STEP) * 7 + Math.floor((e.clientY - box.top - 18) / STEP) - offset;
            if (e.clientY - box.top > 18 && days[i] && days[i] <= today) setPicked(days[i]);
          }}
        >
          {days.map((d, i) => {
            const { x, y } = place(i);
            return (
              <g key={d}>
                {d.endsWith('-01') && (
                  <text x={d.slice(5, 7) === '01' ? 0 : x + (y > 18 ? STEP : 0)} y={10} fontSize={11} fill="var(--sub)">
                    {capitalize(MONTHS[+d.slice(5, 7) - 1].slice(0, 3))}
                  </text>
                )}
                <rect
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  rx={3.5}
                  fill={`var(--heat-${level(summaryFor(stats, d))})`}
                  opacity={d > today ? 0.4 : 1}
                  stroke={d === picked ? 'var(--fg)' : 'none'}
                  strokeWidth={1.5}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-3 flex min-h-5 items-center justify-between gap-3 text-[12px] text-sub">
        <span className="tabular-nums" aria-live="polite">
          {info ? `${formatFull(info.date)}: ${info.done} ta odat` : 'Kunni bosib ko‘ring'}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          Kam
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className="size-2.5 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />
          ))}
          Ko‘p
        </span>
      </div>
    </div>
  );
}
