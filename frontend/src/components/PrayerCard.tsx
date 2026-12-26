import { Check, ChevronRight, MoonStar } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Lazily } from '../pages/TodayPage';
import { togglePrayer } from '../services/actions';
import { loadPrayerTimes, usePrayerTimes } from '../services/prayer';
import { useData } from '../services/store';
import { toast } from '../services/toast';
import type { DateKey } from '../types';
import { addDays } from '../utils/date';
import { clockNow, formatLeft, nextPrayer, PRAYERS } from '../utils/prayer';

const PrayerSheet = lazy(() => import('./PrayerSheet'));

/** 'HH:MM' in Andijon, renewed every few seconds. */
function useClock() {
  const [now, setNow] = useState(clockNow);
  useEffect(() => {
    const update = () => setNow(clockNow());
    update();
    const timer = setInterval(update, 10_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
}

export function PrayerCard({ date, today }: { date: DateKey; today: DateKey }) {
  const { show, marks } = useData((d) => d.prayers);
  const { days, failed } = usePrayerTimes();
  const now = useClock();
  const [open, setOpen] = useState(false);
  if (!show) return null;

  const times = days[date];
  const done = marks[date] ?? [];
  const next = date === today ? nextPrayer(now, days[today], days[addDays(today, 1)]) : null;
  return (
    <section className="mt-3" aria-label="Namoz">
      <div className="card px-2 pt-1 pb-3">
        <button type="button" onClick={() => setOpen(true)} className="press flex min-h-13 w-full items-center gap-2.5 px-2 text-left">
          <MoonStar className="size-5 shrink-0 text-accent-soft" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Namoz</span>
            {next && (
              <span className="block truncate text-[13px] text-sub">
                {next.label}gacha {formatLeft(next.left)}
              </span>
            )}
          </span>
          <span className="text-[14px] text-sub tabular-nums">{done.length} / 5</span>
          <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
        <div className="flex">
          {PRAYERS.map((p) => {
            const on = done.includes(p.id);
            const time = times?.[p.at];
            const early = date > today || (date === today && !!time && time > now);
            const isNext = next?.label === p.label && next.time === time;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                aria-label={`${p.label}${time ? `, ${time}` : ''}: ${on ? 'o‘qildi' : 'o‘qilmagan'}`}
                onClick={() => (early && !on ? toast(`${p.label} vaqti hali kirmagan.`) : togglePrayer(date, p.id))}
                className="press flex min-w-0 flex-1 flex-col items-center gap-1.5 py-1"
              >
                <span className={`text-[12px] ${isNext ? 'font-semibold text-accent-soft' : 'text-sub'}`}>{p.label}</span>
                <span
                  className={`grid size-9 place-items-center rounded-full border-2 transition-colors ${
                    on ? 'border-accent bg-accent text-white' : isNext ? 'border-accent-soft' : early ? 'border-line' : 'border-muted'
                  }`}
                >
                  {on && <Check className="size-4.5" strokeWidth={3} aria-hidden />}
                </span>
                <span className={`text-[13px] tabular-nums ${isNext ? 'font-semibold' : 'text-sub'}`}>{time ?? '–:–'}</span>
              </button>
            );
          })}
        </div>
        {!times && failed && date <= addDays(today, 7) && (
          <button type="button" onClick={() => void loadPrayerTimes()} className="press mt-1 min-h-11 w-full text-[13px] text-sub">
            Vaqtlar yuklanmadi. <span className="font-medium text-accent-soft">Qayta urinish</span>
          </button>
        )}
      </div>
      <Suspense>
        <Lazily when={open}>
          <PrayerSheet open={open} onClose={() => setOpen(false)} today={today} />
        </Lazily>
      </Suspense>
    </section>
  );
}
