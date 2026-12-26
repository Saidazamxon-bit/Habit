import type { Completions, CustomReminder, DateKey, Finance, Goal, GoalCategory, Habit, PastSchedule, PrayerId, Prayers, TransactionType } from '../types';
import { ALL_DAYS } from './date';
import { MAX_AMOUNT, TX_CATEGORIES } from './finance';
import { PRAYERS } from './prayer';
import { CATEGORIES, normalizeGoal } from './goals';

/*
 * Reads a backup file on the device. The file may be damaged or edited by hand, and whatever gets
 * through here is shown on every start, so each value is checked and anything unusable is rejected.
 */

export interface BackupData {
  habits: Habit[];
  completions: Completions;
  goals: Goal[];
  /** missing in files made before this section existed; the current records are then kept */
  finance?: Finance;
  reminders?: CustomReminder[];
  prayers?: Prayers;
}

class BadBackup extends Error {}
const bad = (): never => {
  throw new BadBackup('Zaxira fayli buzilgan yoki HABIT’ga tegishli emas.');
};

type Row = Record<string, unknown>;
const row = (v: unknown): Row => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : bad());
const rows = (v: unknown, max: number): unknown[] => (v === undefined ? [] : Array.isArray(v) && v.length <= max ? v : bad());
const text = (v: unknown, max: number, required = false): string =>
  typeof v === 'string' && v.length <= max && (!required || v.trim() !== '') ? v : v === undefined && !required ? '' : bad();
const int = (v: unknown, min: number, max: number, fallback?: number): number =>
  v === undefined && fallback !== undefined ? fallback : Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : bad();
const flag = (v: unknown, fallback: boolean): boolean => (v === undefined ? fallback : typeof v === 'boolean' ? v : bad());
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T => (allowed.includes(v as T) ? (v as T) : bad());
const date = (v: unknown): DateKey => {
  if (typeof v !== 'string' || !/^2[01]\d\d-\d\d-\d\d$/.test(v)) return bad();
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(v) ? v : bad();
};
const weekdays = (v: unknown): number[] => {
  if (v === undefined) return ALL_DAYS;
  const days = [...new Set(rows(v, 7).map((d) => int(d, 1, 7)))].sort();
  return days.length ? days : bad();
};
const FREQUENCIES = ['daily', 'weekdays', 'weekly'] as const;

function habit(v: unknown, position: number): Habit {
  const h = row(v);
  return {
    id: text(h.id, 64, true),
    title: text(h.title, 80, true),
    description: text(h.description, 500),
    icon: text(h.icon, 32),
    color: /^#[0-9a-f]{6}$/i.test(String(h.color)) ? String(h.color) : bad(),
    frequency: oneOf(h.frequency, FREQUENCIES),
    weekdays: weekdays(h.weekdays),
    weekly_target: int(h.weekly_target, 1, 7, 3),
    target: int(h.target, 1, 100, 1),
    start_date: date(h.start_date),
    schedule_history: rows(h.schedule_history, 100)
      .map((x): PastSchedule => {
        const s = row(x);
        return {
          until: date(s.until),
          active: flag(s.active, true),
          frequency: oneOf(s.frequency, FREQUENCIES),
          weekdays: weekdays(s.weekdays),
          weekly_target: int(s.weekly_target, 1, 7, 3),
        };
      })
      .sort((a, b) => a.until.localeCompare(b.until)),
    position,
    is_active: flag(h.is_active, true),
    reminder_enabled: flag(h.reminder_enabled, false),
    reminder_time: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(h.reminder_time)) ? String(h.reminder_time) : '09:00',
    reminder_weekdays: weekdays(h.reminder_weekdays),
  };
}

function goal(v: unknown): Goal {
  const g = row(v);
  return normalizeGoal({
    id: text(g.id, 64, true),
    title: text(g.title, 120, true),
    description: text(g.description, 1000),
    category: oneOf(g.category, Object.keys(CATEGORIES) as GoalCategory[]),
    start_date: date(g.start_date),
    deadline: g.deadline == null ? null : date(g.deadline),
    progress: int(g.progress, 0, 100, 0),
    status: oneOf(g.status, ['active', 'paused', 'completed'] as const),
    tasks: rows(g.tasks, 200).map((x, position) => {
      const t = row(x);
      return { id: text(t.id, 64, true), title: text(t.title, 200, true), is_completed: flag(t.is_completed, false), position };
    }),
  });
}

const unique = <T extends { id: string }>(list: T[]): T[] => (new Set(list.map((x) => x.id)).size === list.length ? list : bad());

function finance(v: unknown): Finance {
  const f = row(v);
  return {
    transactions: unique(
      rows(f.transactions, 100_000).map((x) => {
        const t = row(x);
        const type = oneOf<TransactionType>(t.type, ['income', 'expense']);
        return { id: text(t.id, 64, true), type, amount: int(t.amount, 1, MAX_AMOUNT), category: oneOf(t.category, Object.keys(TX_CATEGORIES[type])), note: text(t.note, 120), date: date(t.date) };
      }),
    ),
    savings: unique(
      rows(f.savings, 200).map((x) => {
        const s = row(x);
        const moves = unique(rows(s.moves, 20_000).map((y) => {
          const m = row(y);
          return { id: text(m.id, 64, true), date: date(m.date), amount: int(m.amount, -MAX_AMOUNT, MAX_AMOUNT) };
        }));
        return { id: text(s.id, 64, true), title: text(s.title, 80, true), target: int(s.target, 0, MAX_AMOUNT, 0), deadline: s.deadline == null ? null : date(s.deadline), moves };
      }),
    ),
  };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
function reminder(v: unknown): CustomReminder {
  const r = row(v);
  return { id: text(r.id, 64, true), title: text(r.title, 80, true), time: TIME.test(String(r.time)) ? String(r.time) : bad(), days: weekdays(r.days), enabled: flag(r.enabled, true) };
}

function prayers(v: unknown): Prayers {
  const p = row(v);
  const ids = PRAYERS.map((x) => x.id);
  const days = Object.entries(row(p.marks));
  if (days.length > 40_000) bad();
  return { show: flag(p.show, true), notify: flag(p.notify, false), marks: Object.fromEntries(days.map(([d, list]) => [date(d), [...new Set(rows(list, 5).map((x) => oneOf<PrayerId>(x, ids)))]])) };
}

export function parseBackup(input: unknown): BackupData {
  const b = row(input);
  if (b.app !== 'HABIT' || b.version !== 1) bad();
  const habits = rows(b.habits, 200).map(habit);
  const goals = rows(b.goals, 500).map(goal);
  const ids = new Set(habits.map((h) => h.id));
  if (ids.size !== habits.length || new Set(goals.map((g) => g.id)).size !== goals.length) bad();
  const completions: Completions = {};
  for (const c of rows(b.completions, 200_000)) {
    const [id, day, count, target] = Array.isArray(c) ? c : bad();
    if (ids.has(id)) (completions[id] ??= {})[date(day)] = [int(count, 1, 100), int(target, 1, 100)];
  }
  return { habits, completions, goals, ...(b.finance !== undefined && { finance: finance(b.finance) }), ...(b.reminders !== undefined && { reminders: unique(rows(b.reminders, 50).map(reminder)) }), ...(b.prayers !== undefined && { prayers: prayers(b.prayers) }) };
}
