import { Briefcase, Bus, CircleEllipsis, Gift, GraduationCap, HeartPulse, House, PartyPopper, ShoppingBag, Smartphone, Utensils, Wallet, type LucideIcon } from 'lucide-react';
import type { DateKey, Finance, Saving, Transaction, TransactionType } from '../types';
import { diffDays, monthOf } from './date';

/** Whole so‘m. The cap keeps every sum exact and every number on one line. */
export const MAX_AMOUNT = 999_999_999_999;

export const EMPTY_FINANCE: Finance = { transactions: [], savings: [] };

interface Category {
  label: string;
  icon: LucideIcon;
}
export const TX_CATEGORIES: Record<TransactionType, Record<string, Category>> = {
  income: {
    salary: { label: 'Ish haqi', icon: Briefcase },
    business: { label: 'Biznes', icon: Wallet },
    gift: { label: 'Sovg‘a', icon: Gift },
    start: { label: 'Boshlang‘ich qoldiq', icon: Wallet },
    other: { label: 'Boshqa', icon: CircleEllipsis },
  },
  expense: {
    food: { label: 'Oziq-ovqat', icon: Utensils },
    transport: { label: 'Transport', icon: Bus },
    home: { label: 'Uy-joy', icon: House },
    shopping: { label: 'Xaridlar', icon: ShoppingBag },
    health: { label: 'Sog‘liq', icon: HeartPulse },
    education: { label: 'Ta’lim', icon: GraduationCap },
    phone: { label: 'Aloqa va internet', icon: Smartphone },
    fun: { label: 'Dam olish', icon: PartyPopper },
    other: { label: 'Boshqa', icon: CircleEllipsis },
  },
};

const group = (n: number) => String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
/** "1 250 000 so‘m", with a real minus sign */
export const formatMoney = (n: number) => `${n < 0 ? '−' : ''}${group(n)}\u00a0so‘m`;
export const formatInput = (n: number) => (n ? group(n) : '');
/** Reads what was typed or pasted; everything but digits is ignored. */
export const parseAmount = (s: string) => Math.min(MAX_AMOUNT, Number(s.replace(/\D/g, '').slice(0, 13)));

const sum = (list: { amount: number }[]) => list.reduce((s, x) => s + x.amount, 0);
export const savedIn = (s: Saving) => sum(s.moves);

/** Money put aside leaves the free balance but stays in the total. */
export function totals(f: Finance): { free: number; saved: number; total: number } {
  const total = f.transactions.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
  const saved = f.savings.reduce((s, x) => s + savedIn(x), 0);
  return { free: total - saved, saved, total };
}

export function monthReport(list: Transaction[], month: string) {
  const items = list.filter((t) => monthOf(t.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const expenses = items.filter((t) => t.type === 'expense');
  const income = sum(items.filter((t) => t.type === 'income'));
  const expense = sum(expenses);
  const byCategory = new Map<string, number>();
  for (const t of expenses) byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
  const categories = [...byCategory].map(([key, amount]) => ({ key, amount, share: Math.round((100 * amount) / expense) })).sort((a, b) => b.amount - a.amount);
  return { items, income, expense, categories };
}

export const savingProgress = (s: Saving) => (s.target ? Math.max(0, Math.min(100, Math.floor((100 * savedIn(s)) / s.target))) : 0);

/** What has to be put aside each month to make the deadline; null when there is nothing to plan. */
export function monthlyNeed(s: Saving, today: DateKey): number | null {
  const left = s.target - savedIn(s);
  if (!s.target || !s.deadline || left <= 0 || s.deadline < today) return null;
  return Math.ceil(left / Math.max(1, Math.ceil(diffDays(today, s.deadline) / 30.44)));
}
