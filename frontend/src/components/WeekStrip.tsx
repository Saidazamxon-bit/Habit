import type { DateKey } from '../types';
import type { DaySummary } from '../utils/stats';
import { formatDay, formatWeekday, WEEKDAYS_SHORT, weekdayOf } from '../utils/date';
import { ProgressRing } from './ProgressRing';

export function WeekStrip({ days, today, selected, onSelect }: { days: DaySummary[]; today: DateKey; selected: DateKey; onSelect: (d: DateKey) => void }) {
  return (
    <div role="group" aria-label="Hafta kunlari" className="card flex px-2 py-3">
      {days.map((d) => {
        const active = d.date === selected;
        const future = d.date > today;
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={active}
            aria-label={`${formatWeekday(d.date)}, ${formatDay(d.date)}${future ? '' : `, ${d.percent}%`}`}
            onClick={() => onSelect(d.date)}
            className="press flex flex-1 flex-col items-center gap-2"
          >
            <span className={`text-[12px] transition-colors ${active ? 'font-semibold text-accent-soft' : 'text-sub'}`}>
              {WEEKDAYS_SHORT[weekdayOf(d.date) - 1]}
            </span>
            <ProgressRing value={future ? 0 : d.percent} size={38} stroke={2.5}>
              <span
                className={`grid size-7.5 place-items-center rounded-full text-[14px] tabular-nums transition-colors ${
                  active ? 'bg-accent font-semibold text-white' : future ? 'text-muted' : 'text-fg'
                }`}
              >
                {+d.date.slice(8)}
              </span>
            </ProgressRing>
            <span className={`size-1 rounded-full ${d.date === today ? 'bg-accent-soft' : ''}`} />
          </button>
        );
      })}
    </div>
  );
}
