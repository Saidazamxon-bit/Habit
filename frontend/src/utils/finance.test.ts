import { expect, it } from 'vitest';
import type { Saving, Transaction } from '../types';
import { formatMoney, monthlyNeed, monthReport, parseAmount, savingProgress, totals } from './finance';

const tx = (type: Transaction['type'], amount: number, date = '2026-12-10', category = 'other'): Transaction => ({ id: `${type}${amount}${date}`, type, amount, date, category, note: '' });
const pot = (target: number, deadline: string | null, ...amounts: number[]): Saving => ({ id: 's', title: 'Kelajak', target, deadline, moves: amounts.map((amount, i) => ({ id: `${i}`, date: '2026-12-01', amount })) });

it('keeps savings out of the free balance but in the total', () => {
  const f = { transactions: [tx('income', 5_000_000), tx('expense', 1_200_000)], savings: [pot(0, null, 1_000_000, -300_000)] };
  expect(totals(f)).toEqual({ free: 3_100_000, saved: 700_000, total: 3_800_000 });
});
it('reports one month', () => {
  const r = monthReport([tx('income', 100), tx('expense', 30, '2026-12-02', 'food'), tx('expense', 10, '2026-12-05', 'home'), tx('expense', 99, '2026-11-30')], '2026-12');
  expect([r.income, r.expense]).toEqual([100, 40]);
  expect(r.categories).toEqual([{ key: 'food', amount: 30, share: 75 }, { key: 'home', amount: 10, share: 25 }]);
  expect(r.items[0].date).toBe('2026-12-10');
});
it('formats and reads amounts', () => {
  expect(formatMoney(-1250000).replaceAll('\u00a0', ' ')).toBe('−1 250 000 so‘m');
  expect(formatMoney(500).replaceAll('\u00a0', ' ')).toBe('500 so‘m');
  expect(parseAmount('1 250 000 so‘m')).toBe(1_250_000);
  expect(parseAmount('')).toBe(0);
});
it('plans the monthly amount', () => {
  expect(monthlyNeed(pot(1_200, '2027-12-25', 0), '2026-12-25')).toBe(100);
  expect(monthlyNeed(pot(100, '2026-12-25', 40), '2026-12-25')).toBe(60);
  expect(monthlyNeed(pot(100, '2027-12-25', 100), '2026-12-25')).toBeNull();
  expect(monthlyNeed(pot(0, '2027-12-25'), '2026-12-25')).toBeNull();
});
it('says 100% only when the target is reached', () => {
  expect(savingProgress(pot(1000, null, 999))).toBe(99);
  expect(savingProgress(pot(1000, null, 1500))).toBe(100);
});
