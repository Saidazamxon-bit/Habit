import { Check } from 'lucide-react';
import { savePrayers, togglePrayer } from '../services/actions';
import { usePrayerTimes } from '../services/prayer';
import { useData } from '../services/store';
import type { DateKey } from '../types';
import { formatDay, range, WEEKDAYS_SHORT, weekdayOf, addDays } from '../utils/date';
import { clockNow, PRAYERS, prayerStreak } from '../utils/prayer';
import { askForPush, PushHint } from './PushHint';
import { Sheet } from './Sheet';
import { Switch } from './ui';

export default function PrayerSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: DateKey }) {
  return (
    <Sheet open={open} onClose={onClose} title="Namoz">
      <Body today={today} />
    </Sheet>
  );
}

function Body({ today }: { today: DateKey }) {
  const { marks, notify } = useData((d) => d.prayers);
  const { days } = usePrayerTimes();
  const times = days[today];
  const week = range(addDays(today, -6), 7);
  const prayed = week.reduce((n, d) => n + (marks[d]?.length ?? 0), 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Ketma-ket to‘liq" value={prayerStreak(marks, today)} unit="kun" />
        <Stat label="Oxirgi 7 kun" value={prayed} unit="/ 35" />
      </div>

      <div className="card px-3 py-4">
        <div className="grid grid-cols-[2.5rem_repeat(5,1fr)] items-center gap-y-1 text-center">
          <span />
          {PRAYERS.map((p) => (
            <span key={p.id} className="text-[12px] text-sub">{p.label}</span>
          ))}
          {week.map((d) => (
            <Day key={d} date={d} today={today} done={marks[d] ?? []} times={days[d]} />
          ))}
        </div>
        <p className="mt-3 px-1 text-[13px] text-sub">O‘tgan kunni ham shu yerda belgilash mumkin.</p>
      </div>

      <div className="card px-4">
        <div className="flex min-h-14 items-center justify-between gap-4">
          <span className="text-[15px]">Vaqti kirganda eslatish</span>
          <Switch
            label="Vaqti kirganda eslatish"
            checked={notify}
            onChange={(v) => {
              savePrayers({ notify: v });
              if (v) void askForPush();
            }}
          />
        </div>
        {notify && <div className="pb-4 empty:hidden [&>p]:mt-0"><PushHint /></div>}
      </div>

      <div className="card divide-y divide-line px-4">
        {times ? (
          PRAYERS.map((p) => [p.label, times[p.at]] as const).toSpliced(1, 0, ['Quyosh chiqishi', times[1]]).map(([label, time]) => (
            <div key={label} className="flex min-h-12 items-center justify-between text-[15px]">
              <span className={label === 'Quyosh chiqishi' ? 'text-sub' : ''}>{label}</span>
              <span className="tabular-nums">{time}</span>
            </div>
          ))
        ) : (
          <p className="py-4 text-[14px] text-sub">Bugungi vaqtlar hali yuklanmagan. Internetga ulaning.</p>
        )}
      </div>
      <p className="px-1 text-[13px] leading-relaxed text-sub">Andijon shahri vaqti, {formatDay(today)}. Vaqtlar AlAdhan xizmatidan, hanafiy mazhabi bo‘yicha. Mahalliy taqvimdan 1–2 daqiqa farq qilishi mumkin.</p>
    </div>
  );
}

function Day({ date, today, done, times }: { date: DateKey; today: DateKey; done: string[]; times?: string[] }) {
  const now = clockNow();
  return (
    <>
      <span className={`text-left text-[13px] ${date === today ? 'font-semibold text-accent-soft' : 'text-sub'}`}>
        {WEEKDAYS_SHORT[weekdayOf(date) - 1]} {+date.slice(8)}
      </span>
      {PRAYERS.map((p) => {
        const on = done.includes(p.id);
        const early = date === today && !!times && times[p.at] > now;
        return (
          <button
            key={p.id}
            type="button"
            disabled={early && !on}
            aria-pressed={on}
            aria-label={`${formatDay(date)}, ${p.label}`}
            onClick={() => togglePrayer(date, p.id)}
            className="press grid h-10 place-items-center disabled:opacity-35"
          >
            <span className={`grid size-6.5 place-items-center rounded-full border-2 transition-colors ${on ? 'border-accent bg-accent text-white' : 'border-muted'}`}>
              {on && <Check className="size-3.5" strokeWidth={3.5} aria-hidden />}
            </span>
          </button>
        );
      })}
    </>
  );
}

function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="card p-4">
      <p className="text-[13px] text-sub">{label}</p>
      <p className="mt-1 text-[22px] font-bold tabular-nums">
        {value} <span className="text-[14px] font-medium text-sub">{unit}</span>
      </p>
    </div>
  );
}

/** The same switch among the other notifications. */
export function PrayerNotify() {
  const { show, notify } = useData((d) => d.prayers);
  if (!show) return null;
  return (
    <div className="card flex min-h-16 items-center justify-between gap-4 px-4">
      <div>
        <p className="text-[15px] font-medium">Namoz vaqtlari</p>
        <p className="text-[13px] text-sub">Andijon vaqti bilan, kuniga 5 marta</p>
      </div>
      <Switch label="Namoz vaqtlari" checked={notify} onChange={(v) => savePrayers({ notify: v })} />
    </div>
  );
}
