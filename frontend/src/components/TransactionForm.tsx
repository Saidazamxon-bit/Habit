import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFooterSubmit } from '../hooks/useFooterSubmit';
import { deleteTransaction, newId, saveTransaction } from '../services/actions';
import { toast } from '../services/toast';
import type { DateKey, Transaction, TransactionType } from '../types';
import { formatMoney, TX_CATEGORIES } from '../utils/finance';
import { AmountField } from './AmountField';
import { ConfirmSheet } from './ConfirmSheet';
import { DateField } from './pickers';
import { Sheet } from './Sheet';
import { Button, Segmented, TextField } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  /** null = a new one of the given type */
  transaction: Transaction | null;
  type: TransactionType;
  today: DateKey;
}

export default function TransactionForm({ open, onClose, transaction, type, today }: Props) {
  const [submit, setSubmit] = useState<() => void>();
  return (
    <Sheet open={open} onClose={onClose} title={transaction ? 'Yozuvni tahrirlash' : 'Yangi yozuv'} footer={<Button onClick={() => submit?.()}>Saqlash</Button>}>
      <Body initial={transaction} type={type} today={today} onClose={onClose} register={setSubmit} />
    </Sheet>
  );
}

const firstCategory = (type: TransactionType) => Object.keys(TX_CATEGORIES[type])[0];

function Body({ initial, type, today, onClose, register }: Omit<Props, 'open' | 'transaction'> & { initial: Transaction | null; register: (f: () => () => void) => void }) {
  const [t, setT] = useState<Transaction>(() => initial ?? { id: newId(), type, amount: 0, category: firstCategory(type), note: '', date: today });
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const set = (patch: Partial<Transaction>) => setT((old) => ({ ...old, ...patch }));

  const save = () => {
    if (!t.amount) {
      setError('Summani kiriting.');
      document.querySelector<HTMLInputElement>('[name=tx-amount]')?.focus();
      return;
    }
    saveTransaction({ ...t, note: t.note.trim() });
    toast(initial ? 'O‘zgarishlar saqlandi' : t.type === 'income' ? 'Kirim qo‘shildi' : 'Chiqim qo‘shildi');
    onClose();
  };
  useFooterSubmit(save, register);

  return (
    <>
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Segmented<TransactionType>
          label="Turi"
          value={t.type}
          onChange={(v) => v !== t.type && set({ type: v, category: firstCategory(v) })}
          options={[
            { value: 'expense', label: 'Chiqim' },
            { value: 'income', label: 'Kirim' },
          ]}
        />
        <AmountField
          label="Summa"
          name="tx-amount"
          value={t.amount}
          error={error}
          onChange={(amount) => {
            set({ amount });
            setError('');
          }}
        />
        <div>
          <p className="mb-2 text-[13px] font-medium text-sub">Turkum</p>
          <div role="radiogroup" aria-label="Turkum" className="flex flex-wrap gap-2">
            {Object.entries(TX_CATEGORIES[t.type]).map(([key, { label, icon: Icon }]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={key === t.category}
                onClick={() => set({ category: key })}
                className={`press flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-[14px] font-medium transition-colors ${key === t.category ? 'bg-accent text-white' : 'bg-elevated text-sub'}`}
              >
                <Icon className="size-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
        </div>
        <TextField label="Izoh (ixtiyoriy)" value={t.note} maxLength={120} autoComplete="off" enterKeyHint="done" onChange={(e) => set({ note: e.target.value })} />
        <div className="card px-4">
          <DateField label="Sana" value={t.date} today={today} max={today} onChange={(d) => d && set({ date: d })} />
        </div>
        {initial && (
          <Button variant="danger" onClick={() => setDeleting(true)}>
            <Trash2 className="size-4" /> O‘chirish
          </Button>
        )}
        <button type="submit" hidden />
      </form>
      {initial && (
        <ConfirmSheet
          open={deleting}
          onClose={() => setDeleting(false)}
          title="Yozuv o‘chirilsinmi?"
          text={`${TX_CATEGORIES[initial.type][initial.category].label}, ${formatMoney(initial.amount)}. Balans qayta hisoblanadi.`}
          confirmLabel="O‘chirish"
          onConfirm={() => {
            onClose();
            deleteTransaction(initial.id);
            toast('Yozuv o‘chirildi');
          }}
        />
      )}
    </>
  );
}
