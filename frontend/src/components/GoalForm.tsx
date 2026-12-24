import { useState } from 'react';
import { useFooterSubmit } from '../hooks/useFooterSubmit';
import { newId, saveGoal } from '../services/actions';
import { toast } from '../services/toast';
import type { DateKey, Goal, GoalCategory } from '../types';
import { CATEGORIES } from '../utils/goals';
import { DateField } from './pickers';
import { Sheet } from './Sheet';
import { Button, TextArea, TextField } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  goal: Goal | null;
  today: DateKey;
}

export default function GoalForm({ open, onClose, goal, today }: Props) {
  const [submit, setSubmit] = useState<() => void>();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={goal ? 'Maqsadni tahrirlash' : 'Yangi maqsad'}
      footer={<Button onClick={() => submit?.()}>{goal ? 'Saqlash' : 'Maqsad qo‘shish'}</Button>}
    >
      <Body initial={goal} today={today} onClose={onClose} register={setSubmit} />
    </Sheet>
  );
}

function Body({ initial, today, onClose, register }: { initial: Goal | null; today: DateKey; onClose: () => void; register: (f: () => () => void) => void }) {
  const [g, setG] = useState<Goal>(
    () => initial ?? { id: newId(), title: '', description: '', category: 'personal', start_date: today, deadline: null, progress: 0, status: 'active', tasks: [] },
  );
  const [error, setError] = useState('');
  const set = (patch: Partial<Goal>) => setG((old) => ({ ...old, ...patch }));

  const save = () => {
    const title = g.title.trim();
    if (!title) {
      setError('Maqsad nomini kiriting.');
      document.querySelector<HTMLInputElement>('[name=goal-title]')?.focus();
      return;
    }
    saveGoal({ ...g, title, description: g.description.trim() });
    toast(initial ? 'O‘zgarishlar saqlandi' : 'Maqsad qo‘shildi');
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
        label="Maqsad nomi"
        name="goal-title"
        value={g.title}
        maxLength={120}
        placeholder="Masalan, ingliz tilini B2 darajaga yetkazish"
        autoComplete="off"
        enterKeyHint="done"
        error={error}
        onChange={(e) => {
          set({ title: e.target.value });
          setError('');
        }}
      />
      <TextArea label="Tavsif (ixtiyoriy)" value={g.description} maxLength={1000} placeholder="Bunga erishsangiz, nima o‘zgaradi?" onChange={(description) => set({ description })} />
      <div>
        <p className="mb-2 text-[13px] font-medium text-sub">Yo‘nalish</p>
        <div role="radiogroup" aria-label="Yo‘nalish" className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORIES) as GoalCategory[]).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === g.category}
              onClick={() => set({ category: c })}
              className={`press min-h-11 rounded-xl px-4 text-[14px] font-medium transition-colors ${c === g.category ? 'bg-accent text-white' : 'bg-elevated text-sub'}`}
            >
              {CATEGORIES[c]}
            </button>
          ))}
        </div>
      </div>
      <div className="card divide-y divide-line px-4">
        <DateField
          label="Boshlanish sanasi"
          value={g.start_date}
          today={today}
          onChange={(d) => d && set({ start_date: d, deadline: g.deadline && g.deadline < d ? d : g.deadline })}
        />
        <DateField label="Muddat" value={g.deadline} today={today} min={g.start_date} clearable onChange={(deadline) => set({ deadline })} />
      </div>
      <button type="submit" hidden />
    </form>
  );
}
