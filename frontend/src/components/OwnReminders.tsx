import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { deleteReminder, newId, saveReminder } from '../services/actions';
import { useData } from '../services/store';
import type { CustomReminder } from '../types';
import { ALL_DAYS, formatWeekdays } from '../utils/date';
import { TimeField } from './pickers';
import { Sheet } from './Sheet';
import { Button, Switch, TextField, WeekdayPicker } from './ui';

const MAX = 50;

/** Reminders for anything: a name, a time and days. */
export function OwnReminders() {
  const list = useData((d) => d.reminders);
  const [editing, setEditing] = useState<CustomReminder | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (r: CustomReminder) => {
    setEditing(r);
    setOpen(true);
  };
  const sorted = [...list].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <section>
      <h3 className="mb-2 px-1 text-[13px] font-medium text-sub">O‘z eslatmalaringiz</h3>
      <div className="card divide-y divide-line px-4">
        {sorted.map((r) => (
          <div key={r.id} className="flex min-h-16 items-center gap-3">
            <button type="button" onClick={() => edit(r)} className="press flex min-w-0 flex-1 items-center gap-1 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{r.title}</span>
                <span className="block text-[13px] text-sub">
                  {r.time} · {formatWeekdays(r.days)}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </button>
            <Switch label={r.title} checked={r.enabled} onChange={(enabled) => saveReminder({ ...r, enabled })} />
          </div>
        ))}
        {list.length < MAX && (
          <button
            type="button"
            onClick={() => edit({ id: newId(), title: '', time: '09:00', days: ALL_DAYS, enabled: true })}
            className="press flex min-h-14 w-full items-center gap-2 text-[15px] font-medium text-accent-soft"
          >
            <Plus className="size-5" aria-hidden /> Eslatma qo‘shish
          </button>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={editing && list.some((r) => r.id === editing.id) ? 'Eslatmani tahrirlash' : 'Yangi eslatma'}>
        {editing && <Form key={editing.id} initial={editing} saved={list.some((r) => r.id === editing.id)} onDone={() => setOpen(false)} />}
      </Sheet>
    </section>
  );
}

function Form({ initial, saved, onDone }: { initial: CustomReminder; saved: boolean; onDone: () => void }) {
  const [r, setR] = useState(initial);
  const [error, setError] = useState('');
  const submit = () => {
    const title = r.title.trim();
    if (!title) return setError('Nima haqida eslatishni yozing.');
    saveReminder({ ...r, title });
    onDone();
  };
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <TextField
        label="Nima haqida eslatilsin?"
        value={r.title}
        error={error}
        maxLength={80}
        placeholder="Masalan, suv ichish"
        onChange={(e) => {
          setError('');
          setR({ ...r, title: e.target.value });
        }}
      />
      <div className="card px-4 pb-4">
        <TimeField label="Vaqti" value={r.time} onChange={(time) => setR((x) => ({ ...x, time }))} />
        <WeekdayPicker label="Eslatma kunlari" value={r.days} onChange={(days) => setR((x) => ({ ...x, days }))} />
      </div>
      <Button type="submit">Saqlash</Button>
      {saved && (
        <Button
          type="button"
          variant="danger"
          onClick={() => {
            deleteReminder(r.id);
            onDone();
          }}
        >
          O‘chirish
        </Button>
      )}
    </form>
  );
}
