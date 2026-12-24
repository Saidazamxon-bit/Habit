import { Check, Pause, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { deleteGoal, deleteTask, newId, saveGoal, saveTask } from '../services/actions';
import { toast } from '../services/toast';
import type { DateKey, Goal } from '../types';
import { formatFull } from '../utils/date';
import { CATEGORIES, deadlineLabel } from '../utils/goals';
import { ConfirmSheet } from './ConfirmSheet';
import GoalForm from './GoalForm';
import { Sheet } from './Sheet';
import { Button, inputClass, ProgressBar } from './ui';

export default function GoalDetail({ goal, today, open, onClose }: { goal: Goal | null; today: DateKey; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open && !!goal} onClose={onClose} title={goal ? CATEGORIES[goal.category] : ''}>
      {goal && <Body goal={goal} today={today} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ goal, today, onClose }: { goal: Goal; today: DateKey; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState('');
  // While dragging, the slider moves freely; the value is saved once on release.
  const [draft, setDraft] = useState<number | null>(null);
  const hasTasks = goal.tasks.length > 0;
  const deadline = deadlineLabel(goal, today);
  const shown = draft ?? goal.progress;

  const commit = () => {
    if (draft !== null && draft !== goal.progress) saveGoal({ ...goal, progress: draft });
    setDraft(null);
  };
  const addTask = () => {
    const text = title.trim();
    if (!text) return;
    saveTask(goal, { id: newId(), title: text, is_completed: false, position: Math.max(-1, ...goal.tasks.map((t) => t.position)) + 1 });
    setTitle('');
  };

  return (
    <>
      <h3 className="text-[22px] leading-tight font-semibold break-words">{goal.title}</h3>
      {goal.description && <p className="mt-2.5 text-[15px] leading-relaxed break-words whitespace-pre-line text-sub">{goal.description}</p>}
      <p className="mt-3 text-[13px] text-sub">
        {formatFull(goal.start_date)}
        {goal.deadline && ` – ${formatFull(goal.deadline)}`}
        {deadline && <span className={deadline.late ? 'text-danger' : ''}> · {deadline.text}</span>}
      </p>

      <div className="card mt-5 p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-[14px] text-sub">{goal.status === 'completed' && draft === null ? 'Bajarildi' : goal.status === 'paused' ? 'To‘xtatilgan' : 'Natija'}</span>
          <span className="text-[24px] font-semibold tabular-nums">{shown}%</span>
        </div>
        {hasTasks ? (
          <>
            <ProgressBar value={goal.progress} color={goal.progress === 100 ? 'var(--success)' : undefined} />
            <p className="mt-3 text-[13px] text-sub">Bajarilgan vazifalar asosida hisoblanadi.</p>
          </>
        ) : (
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={shown}
            aria-label="Natija, foizda"
            onChange={(e) => setDraft(+e.target.value)}
            onPointerUp={commit}
            onTouchEnd={commit}
            onKeyUp={commit}
            onBlur={commit}
            className="h-8 w-full touch-none accent-(--accent)"
          />
        )}
      </div>

      <h4 className="mt-6 mb-2.5 text-[15px] font-semibold">
        Vazifalar {hasTasks && <span className="font-normal text-sub tabular-nums">{goal.tasks.filter((t) => t.is_completed).length} / {goal.tasks.length}</span>}
      </h4>
      {hasTasks && (
        <ul className="card mb-2.5 divide-y divide-line">
          {goal.tasks.map((t) => (
            <li key={t.id} className="flex items-center">
              <button
                type="button"
                role="checkbox"
                aria-checked={t.is_completed}
                onClick={() => saveTask(goal, { ...t, is_completed: !t.is_completed })}
                className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left"
              >
                <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${t.is_completed ? 'border-accent bg-accent text-white' : 'border-line'}`}>
                  {t.is_completed && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className={`min-w-0 text-[15px] break-words transition-colors ${t.is_completed ? 'text-sub line-through' : ''}`}>{t.title}</span>
              </button>
              <button type="button" aria-label={`${t.title}: o‘chirish`} onClick={() => deleteTask(goal, t.id)} className="press grid size-12 shrink-0 place-items-center text-muted">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addTask();
        }}
      >
        <input
          value={title}
          maxLength={200}
          aria-label="Yangi vazifa"
          placeholder="Yangi vazifa"
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setTitle(e.target.value)}
          className={`${inputClass} h-13 min-w-0 flex-1`}
        />
        <button type="submit" aria-label="Vazifa qo‘shish" disabled={!title.trim()} className="press grid size-13 shrink-0 place-items-center rounded-2xl bg-accent text-white disabled:bg-elevated disabled:text-muted">
          <Plus className="size-5" />
        </button>
      </form>

      <div className="mt-6 space-y-2.5">
        {!hasTasks && goal.status !== 'completed' && (
          <Button onClick={() => saveGoal({ ...goal, progress: 100 })}>
            <Check className="size-4.5" /> Bajarildi deb belgilash
          </Button>
        )}
        <div className="flex gap-2.5">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Tahrirlash
          </Button>
          {goal.status !== 'completed' && (
            <Button variant="secondary" onClick={() => saveGoal({ ...goal, status: goal.status === 'paused' ? 'active' : 'paused' })}>
              {goal.status === 'paused' ? <Play className="size-4" /> : <Pause className="size-4" />}
              {goal.status === 'paused' ? 'Davom ettirish' : 'To‘xtatish'}
            </Button>
          )}
        </div>
        <Button variant="danger" onClick={() => setDeleting(true)}>
          <Trash2 className="size-4" /> O‘chirish
        </Button>
      </div>

      <GoalForm open={editing} onClose={() => setEditing(false)} goal={goal} today={today} />
      <ConfirmSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Maqsad o‘chirilsinmi?"
        text={`“${goal.title}” va uning vazifalari o‘chiriladi.`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          onClose();
          deleteGoal(goal.id);
          toast('Maqsad o‘chirildi');
        }}
      />
    </>
  );
}
