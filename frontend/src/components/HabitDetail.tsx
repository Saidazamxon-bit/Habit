import { Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BACKEND } from '../services/config';
import { deleteHabit, saveHabit, setCount } from '../services/actions';
import { useData } from '../services/store';
import { toast } from '../services/toast';
import type { DateKey, Habit } from '../types';
import { formatFull, monthOf } from '../utils/date';
import { scheduleLabel } from '../utils/habits';
import { habitStreak, habitWeekPercent, isDone, isPlanned } from '../utils/stats';
import { ConfirmSheet } from './ConfirmSheet';
import { HabitBadge } from './HabitCard';
import HabitForm from './HabitForm';
import { MonthGrid, MonthNav } from './MonthCalendar';
import { Sheet } from './Sheet';
import { Button, Stepper } from './ui';

export default function HabitDetail({ habit, today, open, onClose }: { habit: Habit | null; today: DateKey; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open && !!habit} onClose={onClose} title="Odat tarixi">
      {habit && <Body habit={habit} today={today} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ habit, today, onClose }: { habit: Habit; today: DateKey; onClose: () => void }) {
  const completions = useData((d) => d.completions);
  const [month, setMonth] = useState(monthOf(today));
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const streak = habitStreak(habit, completions, today);
  const marks = completions[habit.id] ?? {};
  const firstMonth = monthOf(Object.keys(marks).reduce((a, b) => (b < a ? b : a), habit.start_date));

  return (
    <>
      <div className="flex items-center gap-4">
        <HabitBadge habit={habit} size={56} />
        <div className="min-w-0">
          <h3 className="text-[20px] leading-tight font-semibold break-words">{habit.title}</h3>
          <p className="mt-1 text-[14px] text-sub">
            {habit.is_active ? scheduleLabel(habit) : 'To‘xtatilgan'}
            {BACKEND && habit.is_active && habit.reminder_enabled && ` · ${habit.reminder_time}`}
          </p>
        </div>
      </div>
      {habit.description && <p className="mt-4 text-[15px] leading-relaxed break-words whitespace-pre-line text-sub">{habit.description}</p>}

      <dl className="mt-5 grid grid-cols-3 gap-2.5">
        {[
          ['Ketma-ket', `${streak.current}`, streak.unit],
          ['Eng yaxshi', `${streak.best}`, streak.unit],
          ['Shu hafta', `${habitWeekPercent(habit, completions, today)}`, '%'],
        ].map(([label, value, unit]) => (
          <div key={label} className="card px-3.5 py-3">
            <dt className="text-[12px] text-sub">{label}</dt>
            <dd className="mt-1 text-[22px] font-semibold tabular-nums">
              {value} <span className="text-[13px] font-normal text-sub">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      {habit.is_active && habit.target > 1 && (
        <div className="mt-4">
          <p className="mb-2 text-[13px] font-medium text-sub">Bugun</p>
          <Stepper label="Bugungi son" value={marks[today]?.[0] ?? 0} min={0} max={100} suffix={`/ ${habit.target}`} onChange={(n) => setCount(habit, today, n)} />
        </div>
      )}

      <div className="card mt-4 px-4 pt-1 pb-4">
        <MonthNav month={month} onChange={setMonth} min={firstMonth} max={monthOf(today)} />
        <MonthGrid
          month={month}
          renderDay={(d) => {
            const done = isDone(completions, habit.id, d);
            const missed = !done && d < today && isPlanned(habit, d);
            const partial = !done && !!marks[d];
            return (
              <span
                role="img"
                aria-label={`${formatFull(d)}${done ? ': bajarildi' : missed ? ': bajarilmadi' : ''}`}
                className={`relative grid size-9 place-items-center rounded-full text-[14px] tabular-nums ${
                  done ? 'font-semibold text-white' : missed ? 'border border-line text-sub' : d > today || d < habit.start_date ? 'text-muted' : ''
                } ${d === today && !done ? 'ring-1 ring-accent' : ''}`}
                style={done ? { background: 'var(--accent)' } : undefined}
              >
                {+d.slice(8)}
                {missed && <span className={`absolute bottom-1 size-1 rounded-full ${partial ? 'bg-accent-soft' : 'bg-muted'}`} />}
              </span>
            );
          }}
        />
        <div className="mt-3 flex justify-center gap-5 text-[12px] text-sub">
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-full bg-accent" /> Bajarildi
          </span>
          {habit.frequency !== 'weekly' && (
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-full border border-muted" /> Bajarilmadi
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil className="size-4" /> Tahrirlash
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            saveHabit({ ...habit, is_active: !habit.is_active });
            toast(habit.is_active ? 'Odat to‘xtatildi' : 'Odat davom ettirildi');
          }}
        >
          {habit.is_active ? <Pause className="size-4" /> : <Play className="size-4" />}
          {habit.is_active ? 'To‘xtatish' : 'Davom ettirish'}
        </Button>
      </div>
      <Button variant="danger" className="mt-2.5" onClick={() => setDeleting(true)}>
        <Trash2 className="size-4" /> O‘chirish
      </Button>

      <HabitForm open={editing} onClose={() => setEditing(false)} habit={habit} today={today} />
      <ConfirmSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Odat o‘chirilsinmi?"
        text={`“${habit.title}” va uning butun tarixi o‘chiriladi. Tarixni saqlab qolish uchun odatni to‘xtatib qo‘yishingiz mumkin.`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          onClose();
          deleteHabit(habit.id);
          toast('Odat o‘chirildi');
        }}
      />
    </>
  );
}
