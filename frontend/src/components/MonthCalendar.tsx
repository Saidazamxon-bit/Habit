import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DateKey } from '../types';
import { addMonths, daysInMonth, formatMonth, range, WEEKDAYS_SHORT, weekdayOf } from '../utils/date';
import { IconButton } from './ui';

export function MonthNav({ month, onChange, min, max }: { month: string; onChange: (m: string) => void; min?: string; max?: string }) {
  return (
    <div className="flex items-center justify-between">
      <IconButton icon={ChevronLeft} label="Oldingi oy" className="-ml-3" disabled={!!min && month <= min} onClick={() => onChange(addMonths(month, -1))} />
      <span className="text-[15px] font-semibold">{formatMonth(month)}</span>
      <IconButton icon={ChevronRight} label="Keyingi oy" className="-mr-3" disabled={!!max && month >= max} onClick={() => onChange(addMonths(month, 1))} />
    </div>
  );
}

export function MonthGrid({ month, renderDay }: { month: string; renderDay: (date: DateKey) => ReactNode }) {
  const first = `${month}-01`;
  return (
    <div className="grid grid-cols-7 gap-y-1 text-center">
      {WEEKDAYS_SHORT.map((d) => (
        <span key={d} className="pb-1 text-[12px] text-muted">
          {d}
        </span>
      ))}
      {range(first, daysInMonth(month)).map((d, i) => (
        <div key={d} style={i === 0 ? { gridColumnStart: weekdayOf(first) } : undefined} className="grid place-items-center">
          {renderDay(d)}
        </div>
      ))}
    </div>
  );
}
