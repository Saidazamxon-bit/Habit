import { Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useFooterSubmit } from '../hooks/useFooterSubmit';
import { deleteSaving, newId, saveSaving } from '../services/actions';
import { toast } from '../services/toast';
import type { DateKey, Saving } from '../types';
import { formatFull } from '../utils/date';
import { formatMoney, monthlyNeed, savedIn, savingProgress } from '../utils/finance';
import { AmountField } from './AmountField';
import { ConfirmSheet } from './ConfirmSheet';
import { DateField } from './pickers';
import { Sheet } from './Sheet';
import { Button, ProgressBar, TextField } from './ui';

interface FormProps {
  open: boolean;
  onClose: () => void;
  saving: Saving | null;
  /** suggested name for a new one */
  suggestion?: string;
  today: DateKey;
}

export function SavingForm({ open, onClose, saving, suggestion = '', today }: FormProps) {
  const [submit, setSubmit] = useState<() => void>();
  return (
    <Sheet open={open} onClose={onClose} title={saving ? 'Jamg‘armani tahrirlash' : 'Yangi jamg‘arma'} footer={<Button onClick={() => submit?.()}>{saving ? 'Saqlash' : 'Jamg‘arma ochish'}</Button>}>
      <FormBody saving={saving} suggestion={suggestion} today={today} onClose={onClose} register={setSubmit} />
    </Sheet>
  );
}

function FormBody({ saving, suggestion, today, onClose, register }: Omit<FormProps, 'open'> & { register: (f: () => () => void) => void }) {
  const [s, setS] = useState<Saving>(() => saving ?? { id: newId(), title: suggestion ?? '', target: 0, deadline: null, moves: [] });
  const [error, setError] = useState('');
  const set = (patch: Partial<Saving>) => setS((old) => ({ ...old, ...patch }));
  const save = () => {
    const title = s.title.trim();
    if (!title) {
      setError('Jamg‘arma nomini kiriting.');
      document.querySelector<HTMLInputElement>('[name=saving-title]')?.focus();
      return;
    }
    saveSaving({ ...s, title });
    toast(saving ? 'O‘zgarishlar saqlandi' : 'Jamg‘arma ochildi');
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
        label="Nomi"
        name="saving-title"
        value={s.title}
        maxLength={80}
        placeholder="Masalan, uy uchun"
        autoComplete="off"
        enterKeyHint="done"
        error={error}
        onChange={(e) => {
          set({ title: e.target.value });
          setError('');
        }}
      />
      <AmountField label="Maqsad summa (ixtiyoriy)" name="saving-target" value={s.target} onChange={(target) => set({ target })} />
      <div className="card px-4">
        <DateField label="Muddat" value={s.deadline} today={today} min={saving ? undefined : today} clearable onChange={(deadline) => set({ deadline })} />
      </div>
      <p className="text-[13px] leading-relaxed text-sub">Summa va muddatni kiritsangiz, har oyda qancha ajratish kerakligi hisoblab beriladi.</p>
      <button type="submit" hidden />
    </form>
  );
}

export function SavingDetail({ saving, free, today, onClose }: { saving: Saving | null; free: number; today: DateKey; onClose: () => void }) {
  return (
    <Sheet open={!!saving} onClose={onClose} title="Jamg‘arma">
      {saving && <DetailBody saving={saving} free={free} today={today} onClose={onClose} />}
    </Sheet>
  );
}

function DetailBody({ saving, free, today, onClose }: { saving: Saving; free: number; today: DateKey; onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saved = savedIn(saving);
  const progress = savingProgress(saving);
  const need = monthlyNeed(saving, today);

  const move = (sign: 1 | -1) => {
    const limit = sign > 0 ? free : saved;
    if (!amount) return setError('Summani kiriting.');
    if (amount > limit) {
      return setError(sign > 0 ? `Balansda yetarli emas: ${formatMoney(Math.max(0, free))}. Avval kirim qo‘shing.` : `Jamg‘armada ${formatMoney(saved)} bor.`);
    }
    saveSaving({ ...saving, moves: [...saving.moves, { id: newId(), date: today, amount: sign * amount }] });
    toast(sign > 0 ? 'Jamg‘armaga qo‘shildi' : 'Balansga qaytarildi');
    setAmount(0);
    setError('');
  };
  const removeMove = (id: string) => {
    const moves = saving.moves.filter((x) => x.id !== id);
    if (savedIn({ ...saving, moves }) < 0) return toast('Bu pulning bir qismi yechib olingan, avval o‘sha yozuvni o‘chiring.', 'error');
    saveSaving({ ...saving, moves });
  };

  return (
    <>
      <h3 className="text-[22px] leading-tight font-semibold break-words">{saving.title}</h3>
      <p className="mt-3 text-[28px] leading-tight font-bold break-words tabular-nums">{formatMoney(saved)}</p>
      {saving.target > 0 && (
        <>
          <p className="mt-1 mb-3 flex justify-between gap-3 text-[14px] text-sub tabular-nums">
            <span>Maqsad: {formatMoney(saving.target)}</span>
            <span className="font-semibold text-fg">{progress}%</span>
          </p>
          <ProgressBar value={progress} color={progress === 100 ? 'var(--success)' : undefined} />
        </>
      )}
      <p className="mt-3 text-[14px] leading-relaxed text-sub">
        {saving.target > 0 && saved >= saving.target
          ? 'Maqsadga yetdingiz.'
          : need !== null
            ? `Ulgurish uchun oyiga ${formatMoney(need)} ajrating.`
            : saving.target > 0 && `Yana ${formatMoney(saving.target - saved)} kerak.`}
        {saving.deadline && ` Muddat: ${formatFull(saving.deadline)}.`}
      </p>

      <form
        noValidate
        className="card mt-5 space-y-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          move(1);
        }}
      >
        <AmountField
          label="Summa"
          name="move-amount"
          value={amount}
          error={error}
          onChange={(v) => {
            setAmount(v);
            setError('');
          }}
        />
        <p className="text-[13px] text-sub tabular-nums">Balansda: {formatMoney(free)}</p>
        <div className="flex gap-2.5">
          <Button type="submit">
            <Plus className="size-4" /> Qo‘shish
          </Button>
          <Button variant="secondary" disabled={saved <= 0} onClick={() => move(-1)}>
            <Minus className="size-4" /> Yechish
          </Button>
        </div>
      </form>

      {saving.moves.length > 0 && (
        <>
          <h4 className="mt-6 mb-2.5 text-[15px] font-semibold">Tarix</h4>
          <ul className="card divide-y divide-line">
            {[...saving.moves].reverse().map((x) => (
              <li key={x.id} className="flex min-h-13 items-center gap-3 pl-4 text-[14px] tabular-nums">
                <span className="flex-1 text-sub">{formatFull(x.date)}</span>
                <span className={`font-medium ${x.amount > 0 ? 'text-success' : ''}`}>
                  {x.amount > 0 && '+'}
                  {formatMoney(x.amount)}
                </span>
                <button type="button" aria-label={`${formatMoney(x.amount)}: yozuvni o‘chirish`} onClick={() => removeMove(x.id)} className="press grid size-12 shrink-0 place-items-center text-muted">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-6 flex gap-2.5">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil className="size-4" /> Tahrirlash
        </Button>
        <Button variant="danger" onClick={() => setDeleting(true)}>
          <Trash2 className="size-4" /> O‘chirish
        </Button>
      </div>
      <SavingForm open={editing} onClose={() => setEditing(false)} saving={saving} today={today} />
      <ConfirmSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Jamg‘arma o‘chirilsinmi?"
        text={`“${saving.title}” o‘chiriladi${saved > 0 ? `, undagi ${formatMoney(saved)} balansga qaytadi` : ''}.`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          onClose();
          deleteSaving(saving.id);
          toast('Jamg‘arma o‘chirildi');
        }}
      />
    </>
  );
}
