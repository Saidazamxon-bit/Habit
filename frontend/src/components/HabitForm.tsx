import { useState } from 'react';
import { useFooterSubmit } from '../hooks/useFooterSubmit';
import { BACKEND } from '../services/config';
import { newId, saveHabit } from '../services/actions';
import { toast } from '../services/toast';
import type { DateKey, Frequency, Habit } from '../types';
import { ALL_DAYS } from '../utils/date';
import { blankHabit } from '../utils/habits';
import { COMMON_ICONS, HABIT_COLORS, HABIT_ICONS, ICON_GROUPS } from '../utils/icons';
import { TimeField } from './pickers';
import { Sheet } from './Sheet';
import { Button, Segmented, Stepper, Switch, TextArea, TextField, WeekdayPicker } from './ui';

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'daily', label: 'Har kuni' },
  { value: 'weekdays', label: 'Ma’lum kunlar' },
  { value: 'weekly', label: 'Haftalik maqsad' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  /** null = create a new habit */
  habit: Habit | null;
  today: DateKey;
}

export default function HabitForm({ open, onClose, habit, today }: Props) {
  // The body mounts anew on every opening, so it always starts from the current values.
  const [submit, setSubmit] = useState<() => void>();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? 'Odatni tahrirlash' : 'Yangi odat'}
      footer={<Button onClick={() => submit?.()}>{habit ? 'Saqlash' : 'Odat qo‘shish'}</Button>}
    >
      <Body initial={habit} today={today} onClose={onClose} register={setSubmit} />
    </Sheet>
  );
}

function Body({ initial, today, onClose, register }: { initial: Habit | null; today: DateKey; onClose: () => void; register: (f: () => () => void) => void }) {
  const [h, setH] = useState<Habit>(() => initial ?? blankHabit(newId(), today));
  const [error, setError] = useState('');
  const set = (patch: Partial<Habit>) => setH((old) => ({ ...old, ...patch }));

  const save = () => {
    const title = h.title.trim();
    if (!title) {
      setError('Odat nomini kiriting.');
      document.querySelector<HTMLInputElement>('[name=habit-title]')?.focus();
      return;
    }
    const all = h.frequency === 'weekdays' && h.weekdays.length === 7;
    saveHabit({ ...h, title, description: h.description.trim(), frequency: all ? 'daily' : h.frequency });
    toast(initial ? 'O‘zgarishlar saqlandi' : 'Odat qo‘shildi');
    onClose();
  };
  useFooterSubmit(save, register);

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <TextField
        label="Odat nomi"
        name="habit-title"
        value={h.title}
        maxLength={80}
        placeholder="Masalan, kitob o‘qish"
        autoComplete="off"
        enterKeyHint="done"
        error={error}
        onChange={(e) => {
          set({ title: e.target.value });
          setError('');
        }}
      />

      <IconPicker value={h.icon} color={h.color} onChange={(icon) => set({ icon })} />

      <div>
        <p className="mb-1 text-[13px] font-medium text-sub">Rang</p>
        <div role="radiogroup" aria-label="Rang" className="flex justify-between">
          {HABIT_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={c.value === h.color}
              aria-label={c.label}
              onClick={() => set({ color: c.value })}
              className="press grid h-11 flex-1 place-items-center"
            >
              <span
                className="size-7 rounded-full transition-shadow"
                style={{ background: c.value, boxShadow: c.value === h.color ? `0 0 0 3px var(--bg2), 0 0 0 5px ${c.value}` : undefined }}
              />
            </button>
          ))}
        </div>
      </div>

      <TextArea label="Tavsif (ixtiyoriy)" value={h.description} maxLength={500} placeholder="Bu odat siz uchun nega muhim?" onChange={(description) => set({ description })} />

      <div>
        <p className="mb-2 text-[13px] font-medium text-sub">Takrorlanish</p>
        <Segmented
          label="Takrorlanish"
          value={h.frequency}
          options={FREQUENCIES}
          onChange={(frequency) =>
            set({ frequency, weekdays: frequency === 'weekdays' ? (h.weekdays.length === 7 ? [1, 2, 3, 4, 5] : h.weekdays) : ALL_DAYS })
          }
        />
        {h.frequency === 'weekdays' && (
          <div className="mt-3">
            <WeekdayPicker label="Odat kunlari" value={h.weekdays} onChange={(weekdays) => set({ weekdays })} />
          </div>
        )}
        {h.frequency === 'weekly' && (
          <div className="mt-3">
            <Stepper label="Haftalik maqsad" value={h.weekly_target} min={1} max={7} suffix="kun haftasiga" onChange={(weekly_target) => set({ weekly_target })} />
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-sub">Kunlik maqsad</p>
        <Stepper label="Kunlik maqsad" value={h.target} min={1} max={100} suffix="marta kuniga" onChange={(target) => set({ target })} />
      </div>

      <div className="card px-4">
        <div className="flex min-h-14 items-center justify-between">
          <span className="text-[15px]">Eslatma</span>
          <Switch label="Eslatma" checked={h.reminder_enabled} onChange={(reminder_enabled) => set({ reminder_enabled })} />
        </div>
        {h.reminder_enabled && (
          <div className="border-t border-line pb-4">
            <TimeField label="Vaqti" value={h.reminder_time} onChange={(reminder_time) => set({ reminder_time })} />
            <WeekdayPicker label="Eslatma kunlari" value={h.reminder_weekdays} onChange={(reminder_weekdays) => set({ reminder_weekdays })} />
            {!BACKEND && <p className="mt-3 text-[13px] leading-relaxed text-sub">Saqlagach, bosh sahifadagi “Taqvimga qo‘shish” ni bosing — signal telefon taqvimidan keladi.</p>}
          </div>
        )}
      </div>
      <button type="submit" hidden />
    </form>
  );
}

function IconPicker({ value, color, onChange }: { value: string; color: string; onChange: (key: string) => void }) {
  const [all, setAll] = useState(false);
  // The chosen icon stays visible even when it is not one of the common ones.
  const common = COMMON_ICONS.includes(value) || !HABIT_ICONS[value] ? COMMON_ICONS : [value, ...COMMON_ICONS.slice(0, -1)];
  const grid = (keys: string[]) => (
    <div className="grid grid-cols-6 gap-2">
      {keys.map((key) => {
        const { icon: Icon, label } = HABIT_ICONS[key];
        const on = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            onClick={() => onChange(key)}
            className={`press grid h-12 place-items-center rounded-xl border transition-colors ${on ? '' : 'border-transparent bg-elevated text-sub'}`}
            style={on ? { color, borderColor: color, background: `color-mix(in srgb, ${color} 14%, transparent)` } : undefined}
          >
            <Icon className="size-5" />
          </button>
        );
      })}
    </div>
  );
  return (
    <div>
      <div className="mb-1 flex min-h-11 items-center justify-between">
        <p className="text-[13px] font-medium text-sub">Belgi</p>
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="press -mr-2 min-h-11 px-2 text-[14px] font-medium text-accent-soft">
          {all ? 'Kamroq ko‘rsatish' : `Barchasi (${Object.keys(HABIT_ICONS).length})`}
        </button>
      </div>
      <div role="radiogroup" aria-label="Belgi" className="space-y-4">
        {all
          ? ICON_GROUPS.map((g) => (
              <div key={g.title}>
                <p className="mb-2 text-[13px] text-muted">{g.title}</p>
                {grid(Object.keys(g.icons))}
              </div>
            ))
          : grid(common)}
      </div>
    </div>
  );
}
