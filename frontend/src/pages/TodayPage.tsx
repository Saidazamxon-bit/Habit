import { ArrowUpDown, Bell, BellOff, CalendarPlus, ChevronDown, ListChecks, Plus } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { BrandMark } from '../components/Brand';
import { HabitBadge, HabitCard } from '../components/HabitCard';
import { InstallCard } from '../components/InstallCard';
import { ProgressRing } from '../components/ProgressRing';
import { EmptyState, IconButton } from '../components/ui';
import { WeekStrip } from '../components/WeekStrip';
import { navigate, useRoute } from '../hooks/useRoute';
import { useNow } from '../hooks/useToday';
import { BACKEND } from '../services/config';
import { useCalendar } from '../services/calendar';
import { newId, saveHabit } from '../services/actions';
import { usePushStatus } from '../services/push';
import { useData } from '../services/store';
import type { DateKey, Habit } from '../types';
import { formatDay, greeting, weekOf } from '../utils/date';
import { blankHabit, TEMPLATES } from '../utils/habits';
import { daySummary, isDone, isPlanned, scheduleOn, weekDone, type DaySummary } from '../utils/stats';

const HabitForm = lazy(() => import('../components/HabitForm'));
const HabitDetail = lazy(() => import('../components/HabitDetail'));
const ReorderList = lazy(() => import('../components/ReorderList'));

export default function TodayPage() {
  const { date: today, hour } = useNow();
  const habits = useData((d) => d.habits);
  const completions = useData((d) => d.completions);
  const name = useData((d) => d.user.name);
  const remindersOn = useData((d) => d.notifications.enabled);
  const push = usePushStatus();
  const calendar = useCalendar();
  const bell = BACKEND ? remindersOn && push === 'on' : calendar.all.length > 0 && calendar.pending.length + calendar.unconfirmed.length === 0;
  // Only for habits the user set a reminder on (or changed later); the general ones wait in the settings.
  const toAdd = BACKEND ? 0 : calendar.pending.filter((r) => habits.some((h) => h.id === r.id)).length;
  const unopened = !BACKEND && toAdd === 0 && calendar.unconfirmed.length > 0;
  const toRemove = BACKEND ? 0 : calendar.stale.length;
  const { habitId } = useRoute();

  const [selected, setSelected] = useState(today);
  useEffect(() => setSelected(today), [today]);
  const [adding, setAdding] = useState(false);
  const [sorting, setSorting] = useState(false);

  // The detail sheet follows the URL, so a notification can open one habit directly.
  const openHabit = useCallback((id: string) => navigate(`/?odat=${id}`), []);
  const detail = habits.find((h) => h.id === habitId) ?? null;

  const week = useMemo(() => weekOf(today).map((d) => daySummary(habits, completions, d)), [habits, completions, today]);
  const summary = week.find((d) => d.date === selected) ?? daySummary(habits, completions, selected);
  const planned = habits.filter((h) => isPlanned(h, selected));
  const flexible = habits.filter((h) => !isPlanned(h, selected) && isFlexible(h, selected));
  // done although it was not on the plan (e.g. the schedule was changed later)
  const extra = habits.filter((h) => !planned.includes(h) && !flexible.includes(h) && isDone(completions, h.id, selected));
  const paused = habits.filter((h) => !h.is_active);
  const activeCount = habits.length - paused.length;

  const card = (h: Habit, weekly = false) => (
    <HabitCard
      key={h.id}
      habit={h}
      date={selected}
      mark={completions[h.id]?.[selected]}
      weekCount={weekly ? weekDone(completions, h.id, selected) : undefined}
      readOnly={selected > today}
      onOpen={openHabit}
    />
  );

  return (
    <>
      <header className="mb-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.18em]">
            <BrandMark size={22} /> HABIT
          </span>
          <IconButton
            icon={bell ? Bell : BellOff}
            label="Bildirishnomalar"
            className="border border-line bg-card"
            onClick={() => navigate('/sozlamalar?ochish=bildirishnomalar')}
          />
        </div>
        <h1 className="mt-4 text-[28px] leading-tight font-bold tracking-tight break-words">
          {greeting(hour)}{name && `, ${name.split(' ')[0]}`}!
        </h1>
        <p className="mt-1 text-[15px] text-sub">Bugun, {formatDay(today)}</p>
      </header>

      <InstallCard />

      {(toAdd + toRemove > 0 || unopened) && (
        <button type="button" onClick={() => navigate('/sozlamalar?ochish=bildirishnomalar')} className="card press mb-3 flex w-full items-center gap-3.5 p-4 text-left">
          <CalendarPlus className="size-6 shrink-0 text-accent-soft" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">{unopened ? 'Eslatmalar: oxirgi qadam qoldi' : toAdd > 0 ? 'Taqvimga qo‘shish' : 'Taqvimni yangilash'}</span>
            <span className="block text-[13px] text-sub">
              {unopened ? 'Saqlangan faylni ochib, taqvimga qo‘shing' : toAdd > 0 ? `${toAdd} ta eslatma hali signal bermaydi` : `${toRemove} ta eski eslatmani taqvimdan o‘chiring`}
            </span>
          </span>
        </button>
      )}

      {habits.length > 0 && (
        <>
          <ProgressCard summary={summary} selected={selected} today={today} />
          <section className="mt-3" aria-label="Haftalik ko‘rinish">
            <WeekStrip days={week} today={today} selected={selected} onSelect={setSelected} />
          </section>
        </>
      )}

      <section className="mt-7">
        <div className="mb-3 flex min-h-11 items-center justify-between">
          <h2 className="text-[19px] font-semibold">{selected === today ? 'Bugungi odatlar' : `${formatDay(selected)} odatlari`}</h2>
          <div className="flex gap-2">
            {(activeCount > 1 || sorting) && (
              <IconButton
                icon={ArrowUpDown}
                label={sorting ? 'Tartiblashni tugatish' : 'Tartiblash'}
                aria-pressed={sorting}
                className={sorting ? 'bg-accent text-white' : 'border border-line bg-card'}
                onClick={() => setSorting(!sorting)}
              />
            )}
            <IconButton icon={Plus} label="Odat qo‘shish" className="bg-accent text-white" onClick={() => setAdding(true)} />
          </div>
        </div>

        {habits.length === 0 ? (
          <Starter today={today} />
        ) : sorting ? (
          <Suspense>
            <ReorderList />
          </Suspense>
        ) : (
          <div className="space-y-2.5">
            {planned.map((h) => card(h))}
            {extra.map((h) => card(h))}
            {planned.length + extra.length + flexible.length === 0 && (
              <EmptyState icon={ListChecks} title="Reja yo‘q" text="Bu kunga odat rejalashtirilmagan." />
            )}
            {flexible.length > 0 && (
              <>
                <h3 className="px-1 pt-3 text-[13px] font-medium text-sub">Haftalik maqsadlar</h3>
                {flexible.map((h) => card(h, true))}
              </>
            )}
          </div>
        )}
        {!sorting && paused.length > 0 && <Paused habits={paused} onOpen={openHabit} />}
      </section>

      <Suspense>
        {/* mounted on demand; stays mounted so that closing is animated */}
        <Lazily when={adding}>
          <HabitForm open={adding} onClose={() => setAdding(false)} habit={null} today={today} />
        </Lazily>
        <Lazily when={!!detail}>
          <HabitDetail habit={detail} today={today} open={!!detail} onClose={() => navigate('/')} />
        </Lazily>
      </Suspense>
    </>
  );
}

const isFlexible = (h: Habit, date: DateKey) => {
  const s = scheduleOn(h, date);
  return s.active && s.frequency === 'weekly' && date >= h.start_date;
};

export function Lazily({ when, children }: { when: boolean; children: React.ReactNode }) {
  const [used, setUsed] = useState(when);
  if (when && !used) setUsed(true);
  return used ? children : null;
}

function ProgressCard({ summary, selected, today }: { summary: DaySummary; selected: DateKey; today: DateKey }) {
  const { done, total, percent } = summary;
  const left = total - done;
  const isToday = selected === today;
  const note =
    selected > today
      ? `${total} ta odat rejalashtirilgan`
      : total === 0
        ? 'Rejalashtirilgan odat yo‘q'
        : left === 0
          ? isToday ? 'Bugungi reja to‘liq bajarildi' : 'Reja to‘liq bajarildi'
          : isToday ? `Yana ${left} ta qoldi` : `${left} ta bajarilmadi`;
  return (
    <section className="card flex items-center gap-5 p-5" aria-live="polite">
      <ProgressRing value={percent} size={112} stroke={9} label={`${percent}% bajarildi`}>
        <span className="text-[27px] font-bold tracking-tight tabular-nums">
          {percent}
          <span className="text-[16px] font-semibold text-sub">%</span>
        </span>
      </ProgressRing>
      <div className="min-w-0">
        <h2 className="text-[14px] text-sub">{isToday ? 'Bugungi natija' : `${formatDay(selected)} natijasi`}</h2>
        <p className="mt-1.5 text-[20px] leading-snug font-semibold tabular-nums">
          {done} / {total} <span className="text-[16px] font-medium">odat bajarildi</span>
        </p>
        <p className={`mt-1.5 text-[14px] ${total > 0 && left === 0 && selected <= today ? 'text-success' : 'text-sub'}`}>{note}</p>
      </div>
    </section>
  );
}

function Starter({ today }: { today: DateKey }) {
  return (
    <EmptyState icon={ListChecks} title="Birinchi odatingizni tanlang" text="Kichik qadamdan boshlang. Tayyor odatni bosing yoki + orqali o‘zingiznikini yarating.">
      <div className="space-y-2 text-left">
        {TEMPLATES.map((t) => (
          <button
            key={t.title}
            type="button"
            onClick={() => saveHabit({ ...blankHabit(newId(), today), ...t })}
            className="press flex w-full items-center gap-3 rounded-2xl bg-elevated p-2.5"
          >
            <HabitBadge habit={t} size={40} />
            <span className="flex-1 text-left text-[15px] font-medium">{t.title}</span>
            <Plus className="mr-1.5 size-4.5 text-sub" aria-hidden />
          </button>
        ))}
      </div>
    </EmptyState>
  );
}

function Paused({ habits, onOpen }: { habits: Habit[]; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex min-h-11 items-center gap-1.5 px-1 text-[14px] text-sub">
        To‘xtatilgan odatlar ({habits.length})
        <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="mt-1 space-y-2.5">
          {habits.map((h) => (
            <button key={h.id} type="button" onClick={() => onOpen(h.id)} className="card press flex w-full items-center gap-3.5 p-3.5 text-left opacity-60">
              <HabitBadge habit={h} />
              <span className="min-w-0 truncate text-[16px] font-medium">{h.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
