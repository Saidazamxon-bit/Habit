import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DateKey } from '../types';
import { formatFull, monthOf } from '../utils/date';
import { MonthGrid, MonthNav } from './MonthCalendar';

/*
 * The browser's own date and time inputs follow the phone's language (often English or Russian),
 * so the app has its own, always in Uzbek and always 24-hour.
 */

const ITEM = 40;
const pad = (n: number) => String(n).padStart(2, '0');

function Wheel({ count, value, onChange, label }: { count: number; value: number; onChange: (v: number) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(value);
  useEffect(() => {
    const el = ref.current!;
    if (Math.round(el.scrollTop / ITEM) !== value) el.scrollTop = value * ITEM;
    latest.current = value;
  }, [value]);
  const onScroll = () => {
    const v = Math.min(count - 1, Math.max(0, Math.round(ref.current!.scrollTop / ITEM)));
    if (v !== latest.current) {
      latest.current = v;
      onChange(v);
    }
  };
  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      onScroll={onScroll}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d) {
          e.preventDefault();
          onChange((value + d + count) % count);
        }
      }}
      className="no-scrollbar h-[200px] w-20 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl"
      style={{ paddingBlock: ITEM * 2, maskImage: 'linear-gradient(transparent, #000 45%, #000 55%, transparent)' }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          onClick={() => ref.current!.scrollTo({ top: i * ITEM, behavior: 'smooth' })}
          className={`grid h-10 snap-center place-items-center text-[22px] tabular-nums transition-colors ${i === value ? 'font-semibold text-fg' : 'text-sub'}`}
        >
          {pad(i)}
        </div>
      ))}
    </div>
  );
}

function Expandable({ label, value, open, onToggle, children }: { label: string; value: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-13 w-full items-center justify-between gap-3">
        <span className="text-[15px]">{label}</span>
        <span className={`flex items-center gap-1.5 text-[15px] font-medium tabular-nums transition-colors ${open ? 'text-accent-soft' : 'text-sub'}`}>
          {value}
          <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </span>
      </button>
      {open && children}
    </div>
  );
}

export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [h, min] = value.split(':').map(Number);
  // Both wheels may still be moving, so each one reads the newest value of the other.
  const now = useRef([h, min]);
  now.current = [h, min];
  const set = (i: 0 | 1, v: number) => {
    now.current = i === 0 ? [v, now.current[1]] : [now.current[0], v];
    onChange(now.current.map(pad).join(':'));
  };
  return (
    <Expandable label={label} value={value} open={open} onToggle={() => setOpen(!open)}>
      <div className="relative flex items-center justify-center gap-2 pb-3">
        <div className="absolute inset-x-6 top-20 h-10 rounded-xl bg-elevated" />
        <Wheel count={24} value={h} onChange={(v) => set(0, v)} label="Soat" />
        <span className="relative text-xl font-semibold">:</span>
        <Wheel count={60} value={min} onChange={(v) => set(1, v)} label="Daqiqa" />
      </div>
    </Expandable>
  );
}

interface DateFieldProps {
  label: string;
  value: DateKey | null;
  today: DateKey;
  min?: DateKey;
  max?: DateKey;
  onChange: (v: DateKey | null) => void;
  clearable?: boolean;
}
export function DateField({ label, value, today, min, max, onChange, clearable }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthOf(value ?? today));
  return (
    <Expandable label={label} value={value ? formatFull(value) : 'Belgilanmagan'} open={open} onToggle={() => setOpen(!open)}>
      <div className="pb-3">
        <MonthNav month={month} onChange={setMonth} min={min && monthOf(min)} max={max && monthOf(max)} />
        <MonthGrid
          month={month}
          renderDay={(d) => (
            <button
              type="button"
              disabled={(!!min && d < min) || (!!max && d > max)}
              aria-pressed={d === value}
              aria-label={formatFull(d)}
              onClick={() => {
                onChange(d);
                setOpen(false);
              }}
              className={`press grid size-10 place-items-center rounded-full text-[15px] tabular-nums disabled:opacity-25 ${
                d === value ? 'bg-accent font-semibold text-white' : d === today ? 'text-accent-soft' : ''
              }`}
            >
              {+d.slice(8)}
            </button>
          )}
        />
        {clearable && value && (
          <button
            type="button"
            className="press mt-2 min-h-11 w-full text-[14px] text-sub"
            onClick={() => {
              onChange(null);
              setOpen(false);
            }}
          >
            Muddatni olib tashlash
          </button>
        )}
      </div>
    </Expandable>
  );
}
