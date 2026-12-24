import { ChartNoAxesColumn, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { MonthNav } from '../components/MonthCalendar';
import { Button, EmptyState, IconButton, PageHeader, ProgressBar } from '../components/ui';
import { YearHeatmap } from '../components/YearHeatmap';
import { navigate } from '../hooks/useRoute';
import { useToday } from '../hooks/useToday';
import { useData } from '../services/store';
import { addDays, capitalize, formatDay, monthOf, range, startOfWeek, WEEKDAYS } from '../utils/date';
import { monthStats, overview, periodStats } from '../utils/stats';

const DayBars = lazy(() => import('../components/DayBars'));

export default function StatsPage() {
  const today = useToday();
  const habits = useData((d) => d.habits);
  const completions = useData((d) => d.completions);
  const stats = useMemo(() => overview(habits, completions, today), [habits, completions, today]);
  const [monday, setMonday] = useState(() => startOfWeek(today));
  const [month, setMonth] = useState(() => monthOf(today));
  const [year, setYear] = useState(() => +today.slice(0, 4));

  if (habits.length === 0 || stats.totalDone === 0) {
    return (
      <>
        <PageHeader title="Statistika" />
        <EmptyState
          icon={ChartNoAxesColumn}
          title="Hali ma’lumot yo‘q"
          text={habits.length === 0 ? 'Odat qo‘shing va bajarishni boshlang — natijalaringiz shu yerda ko‘rinadi.' : 'Birinchi odatingizni bajarilgan deb belgilang — natijalaringiz shu yerda ko‘rinadi.'}
        >
          <Button onClick={() => navigate('/')}>Bugungi odatlarga o‘tish</Button>
        </EmptyState>
      </>
    );
  }

  const week = periodStats(stats, range(monday, 7));
  const m = monthStats(stats, month);
  const firstYear = +stats.firstDay.slice(0, 4);
  const thisYear = +today.slice(0, 4);

  return (
    <>
      <PageHeader title="Statistika" subtitle="Barcha natijalaringiz bir joyda" />

      <section className="card mb-2.5 flex items-center justify-between p-5">
        <div>
          <h2 className="text-[14px] text-sub">Ketma-ket kunlar</h2>
          <p className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">
            {stats.currentStreak} <span className="text-[17px] font-medium text-sub">kun</span>
          </p>
          <p className="mt-2 text-[13px] text-sub">Kamida bitta odat bajarilgan kunlar</p>
        </div>
        <span className="grid size-14 place-items-center rounded-2xl bg-accent/12 text-accent-soft">
          <Flame className="size-7" aria-hidden />
        </span>
      </section>
      <dl className="grid grid-cols-2 gap-2.5">
        <Tile label="Eng yaxshi natija" value={stats.bestStreak} unit="kun" />
        <Tile label="Umumiy bajarilish" value={stats.rate} unit="%" />
        <Tile label="Jami bajarilgan" value={stats.totalDone} unit="marta" />
        <Tile label="Faol odatlar" value={stats.activeHabits} unit="ta" />
      </dl>

      <Section title="Haftalik natija" value={`${week.rate}%`} note={`${week.done} / ${week.total} bajarildi`}>
        <div className="mb-2 flex items-center justify-between">
          <IconButton icon={ChevronLeft} label="Oldingi hafta" className="-ml-3" disabled={monday <= stats.firstDay} onClick={() => setMonday(addDays(monday, -7))} />
          <span className="text-[14px] font-medium tabular-nums">
            {formatDay(monday)} – {formatDay(addDays(monday, 6))}
          </span>
          <IconButton icon={ChevronRight} label="Keyingi hafta" className="-mr-3" disabled={addDays(monday, 7) > today} onClick={() => setMonday(addDays(monday, 7))} />
        </div>
        <Suspense fallback={<div className="h-44" />}>
          <DayBars days={week.days} mode="week" label={`Haftalik natija: ${week.rate}%`} />
        </Suspense>
      </Section>

      <Section title="Oylik natija" value={`${m.rate}%`} note={`${m.done} / ${m.total} bajarildi`}>
        <MonthNav month={month} onChange={setMonth} min={monthOf(stats.firstDay)} max={monthOf(today)} />
        <div className="mt-1 mb-4">
          <ProgressBar value={m.rate} />
        </div>
        <Suspense fallback={<div className="h-44" />}>
          <DayBars days={m.days} mode="month" label={`Oylik natija: ${m.rate}%`} />
        </Suspense>
        {m.best.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="mb-1 text-[13px] text-sub">Eng samarali kunlar</h3>
            <ol>
              {m.best.map((b) => (
                <li key={b.weekday} className="flex justify-between py-1.5 text-[15px]">
                  <span>{capitalize(WEEKDAYS[b.weekday - 1])}</span>
                  <span className="text-sub tabular-nums">
                    {b.rate}% · {b.done} ta
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Section>

      <Section title="Yillik faollik">
        <div className="mb-2 flex items-center justify-between">
          <IconButton icon={ChevronLeft} label="Oldingi yil" className="-ml-3" disabled={year <= firstYear} onClick={() => setYear(year - 1)} />
          <span className="text-[15px] font-semibold tabular-nums">{year}</span>
          <IconButton icon={ChevronRight} label="Keyingi yil" className="-mr-3" disabled={year >= thisYear} onClick={() => setYear(year + 1)} />
        </div>
        <YearHeatmap year={year} stats={stats} today={today} />
      </Section>
    </>
  );
}

function Tile({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="card px-4 py-3.5">
      <dt className="text-[13px] text-sub">{label}</dt>
      <dd className="mt-1 text-[24px] font-semibold tabular-nums">
        {value} <span className="text-[14px] font-normal text-sub">{unit}</span>
      </dd>
    </div>
  );
}

function Section({ title, value, note, children }: { title: string; value?: string; note?: string; children: ReactNode }) {
  return (
    <section className="card mt-2.5 p-5">
      <div className="mb-3 flex items-start justify-between">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {value && (
          <div className="text-right tabular-nums">
            <p className="text-[20px] leading-tight font-semibold">{value}</p>
            <p className="text-[12px] text-sub">{note}</p>
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
