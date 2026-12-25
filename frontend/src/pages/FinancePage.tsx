import { ArrowDownLeft, ArrowUpRight, PiggyBank, Plus, Wallet } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { MonthNav } from '../components/MonthCalendar';
import { Button, EmptyState, IconButton, PageHeader, ProgressBar } from '../components/ui';
import { useToday } from '../hooks/useToday';
import { useData } from '../services/store';
import type { Saving, Transaction, TransactionType } from '../types';
import { formatDay, monthOf } from '../utils/date';
import { formatMoney, monthReport, savedIn, savingProgress, totals, TX_CATEGORIES } from '../utils/finance';
import { Lazily } from './TodayPage';

const TransactionForm = lazy(() => import('../components/TransactionForm'));
const loadSavings = () => import('../components/SavingSheets');
const SavingForm = lazy(() => loadSavings().then((x) => ({ default: x.SavingForm })));
const SavingDetail = lazy(() => loadSavings().then((x) => ({ default: x.SavingDetail })));

export default function FinancePage() {
  const today = useToday();
  const finance = useData((d) => d.finance);
  const { free, saved, total } = useMemo(() => totals(finance), [finance]);
  const [month, setMonth] = useState(monthOf(today));
  const report = useMemo(() => monthReport(finance.transactions, month), [finance.transactions, month]);
  // Kept after closing, so the sheet does not change its content while it slides away.
  const [form, setForm] = useState<{ open: boolean; type: TransactionType; transaction: Transaction | null }>({ open: false, type: 'expense', transaction: null });
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = finance.savings.find((s) => s.id === openId) ?? null;
  const add = (type: TransactionType) => setForm({ open: true, type, transaction: null });

  return (
    <>
      <PageHeader title="Moliya" />
      <div className="card p-5">
        <p className="text-[14px] text-sub">Balans</p>
        <p className={`mt-1 ${formatMoney(free).length > 16 ? 'text-[21px]' : 'text-[30px]'} leading-tight font-bold tracking-tight break-words tabular-nums ${free < 0 ? 'text-danger' : ''}`}>{formatMoney(free)}</p>
        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-[14px] tabular-nums">
          <div className="flex justify-between gap-3">
            <dt className="text-sub">Jamg‘armada</dt>
            <dd className="font-medium">{formatMoney(saved)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-sub">Umumiy</dt>
            <dd className="font-medium">{formatMoney(total)}</dd>
          </div>
        </dl>
      </div>
      <div className="mt-3 flex gap-2.5">
        <Button variant="secondary" onClick={() => add('income')}>
          <ArrowDownLeft className="size-4.5 text-success" /> Kirim
        </Button>
        <Button variant="secondary" onClick={() => add('expense')}>
          <ArrowUpRight className="size-4.5 text-danger" /> Chiqim
        </Button>
      </div>

      <section className="mt-7">
        <div className="mb-3 flex min-h-11 items-center justify-between">
          <h2 className="text-[19px] font-semibold">Jamg‘armalar</h2>
          <IconButton icon={Plus} label="Jamg‘arma qo‘shish" className="bg-accent text-white" onClick={() => setAdding(true)} />
        </div>
        {finance.savings.length === 0 ? (
          <EmptyState icon={PiggyBank} title="Kelajak uchun jamg‘aring" text="Uy, o‘qish yoki kutilmagan holat uchun pul ajratib boring.">
            <Button onClick={() => setAdding(true)}>Jamg‘arma ochish</Button>
          </EmptyState>
        ) : (
          <div className="space-y-2.5">
            {finance.savings.map((s) => (
              <SavingCard key={s.id} saving={s} onOpen={() => setOpenId(s.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-7">
        <h2 className="mb-3 text-[19px] font-semibold">Oylik hisobot</h2>
        <div className="card p-4">
          <MonthNav month={month} onChange={setMonth} max={monthOf(today)} />
          <dl className="mt-3 space-y-1.5 text-[14px] tabular-nums">
            <div className="flex justify-between gap-3">
              <dt className="text-sub">Kirim</dt>
              <dd className="font-medium text-success">{formatMoney(report.income)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-sub">Chiqim</dt>
              <dd className="font-medium">{formatMoney(report.expense)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-sub">Farq</dt>
              <dd className="font-medium">{formatMoney(report.income - report.expense)}</dd>
            </div>
          </dl>
          {report.categories.length > 0 && (
            <ul className="mt-4 space-y-3.5 border-t border-line pt-4">
              {report.categories.map((c) => (
                <li key={c.key}>
                  <p className="mb-1.5 flex justify-between gap-3 text-[13px] tabular-nums">
                    <span>{TX_CATEGORIES.expense[c.key].label}</span>
                    <span className="text-sub">
                      {formatMoney(c.amount)} · {c.share}%
                    </span>
                  </p>
                  <ProgressBar value={c.share} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mt-3">
          {report.items.length === 0 ? (
            <EmptyState icon={Wallet} title="Yozuv yo‘q" text="Kirim va chiqimlaringizni qo‘shing, balans o‘zi hisoblanadi." />
          ) : (
            <ul className="card divide-y divide-line overflow-hidden">
              {report.items.map((t) => (
                <TransactionRow key={t.id} transaction={t} onOpen={() => setForm({ open: true, type: t.type, transaction: t })} />
              ))}
            </ul>
          )}
        </div>
      </section>

      <Suspense>
        <Lazily when={form.open}>
          <TransactionForm open={form.open} onClose={() => setForm((f) => ({ ...f, open: false }))} transaction={form.transaction} type={form.type} today={today} />
        </Lazily>
        <Lazily when={adding}>
          <SavingForm open={adding} onClose={() => setAdding(false)} saving={null} suggestion={finance.savings.length ? '' : 'Kelajak uchun'} today={today} />
        </Lazily>
        <Lazily when={!!opened}>
          <SavingDetail saving={opened} free={free} today={today} onClose={() => setOpenId(null)} />
        </Lazily>
      </Suspense>
    </>
  );
}

function SavingCard({ saving, onOpen }: { saving: Saving; onOpen: () => void }) {
  const progress = savingProgress(saving);
  return (
    <button type="button" onClick={onOpen} className="card press block w-full p-5 text-left">
      <span className="line-clamp-2 text-[16px] font-semibold break-words">{saving.title}</span>
      <span className="mt-1 flex justify-between gap-3 text-[14px] text-sub tabular-nums">
        <span>
          <span className="font-medium text-fg">{formatMoney(savedIn(saving))}</span>
          {saving.target > 0 && ` / ${formatMoney(saving.target)}`}
        </span>
        {saving.target > 0 && <span className="font-semibold text-fg">{progress}%</span>}
      </span>
      {saving.target > 0 && (
        <span className="mt-3 block">
          <ProgressBar value={progress} color={progress === 100 ? 'var(--success)' : undefined} />
        </span>
      )}
    </button>
  );
}

function TransactionRow({ transaction: t, onOpen }: { transaction: Transaction; onOpen: () => void }) {
  const { label, icon: Icon } = TX_CATEGORIES[t.type][t.category];
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3.5 p-4 text-left active:bg-elevated">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent-soft">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{t.note || label}</span>
          <span className="block truncate text-[13px] text-sub">
            {formatDay(t.date)}
            {t.note && ` · ${label}`}
          </span>
        </span>
        <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${t.type === 'income' ? 'text-success' : ''}`}>
          {t.type === 'income' ? '+' : ''}
          {formatMoney(t.type === 'income' ? t.amount : -t.amount)}
        </span>
      </button>
    </li>
  );
}
