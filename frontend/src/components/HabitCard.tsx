import { Bell, Check } from 'lucide-react';
import { memo } from 'react';
import { BACKEND } from '../services/config';
import { setCount } from '../services/actions';
import type { DateKey, Habit, Mark } from '../types';
import { scheduleLabel } from '../utils/habits';
import { habitIcon } from '../utils/icons';
import { ProgressRing } from './ProgressRing';

export function HabitBadge({ habit, size = 46 }: { habit: Pick<Habit, 'icon' | 'color'>; size?: number }) {
  const Icon = habitIcon(habit.icon);
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[14px]"
      style={{ width: size, height: size, color: habit.color, background: `color-mix(in srgb, ${habit.color} 14%, transparent)` }}
    >
      <Icon style={{ width: size * 0.46, height: size * 0.46 }} aria-hidden />
    </span>
  );
}

interface Props {
  habit: Habit;
  date: DateKey;
  mark?: Mark;
  /** for "weekly" habits: days done this week */
  weekCount?: number;
  readOnly: boolean;
  onOpen: (id: string) => void;
}

export const HabitCard = memo(function HabitCard({ habit, date, mark, weekCount, readOnly, onOpen }: Props) {
  const count = mark?.[0] ?? 0;
  const target = mark?.[1] ?? habit.target;
  const done = count >= target;
  const reminder = BACKEND && habit.reminder_enabled;

  const details: string[] = [];
  if (target > 1) details.push(`${count} / ${target}`);
  if (weekCount !== undefined) details.push(`Hafta: ${weekCount} / ${habit.weekly_target}`);
  if (details.length === 0 && !reminder) details.push(scheduleLabel(habit));

  // One tap adds one; a tap on a finished habit takes the last one back.
  const toggle = () => {
    navigator.vibrate?.(8);
    setCount(habit, date, done ? target - 1 : count + 1);
  };

  return (
    <div className="card flex items-center pl-3.5">
      <button type="button" onClick={() => onOpen(habit.id)} className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 text-left">
        <HabitBadge habit={habit} />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[16px] font-medium transition-colors ${done ? 'text-sub' : ''}`}>{habit.title}</span>
          <span className="mt-0.5 flex items-center gap-2 text-[13px] text-sub tabular-nums">
            {reminder && (
              <span className="flex items-center gap-1">
                <Bell className="size-3" aria-label="Eslatma" />
                {habit.reminder_time}
              </span>
            )}
            {details.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>
      </button>
      <button
        type="button"
        disabled={readOnly}
        onClick={toggle}
        aria-pressed={done}
        aria-label={done ? `${habit.title}: bajarildi. Bekor qilish` : `${habit.title}: bajarildi deb belgilash`}
        className="press grid size-16 shrink-0 place-items-center disabled:opacity-35"
      >
        <span className="relative grid place-items-center">
          <ProgressRing value={done ? 100 : (count / target) * 100} size={34} stroke={2.5} />
          <span
            className={`absolute inset-0 grid place-items-center rounded-full bg-accent text-white transition-[transform,opacity] duration-250 ${done ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}
          >
            <Check className="size-4.5" strokeWidth={3} />
          </span>
        </span>
      </button>
    </div>
  );
});
