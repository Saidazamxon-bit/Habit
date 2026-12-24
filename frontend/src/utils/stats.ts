import type { Completions, DateKey, Habit, Schedule } from '../types';
import { addDays, daysInMonth, diffDays, range, startOfWeek, weekdayOf } from './date';

/*
 * All numbers in the app come from here and only from recorded completions.
 *
 * - A habit is "planned" on a day by the schedule that was in force that day.
 * - "Haftalik maqsad" habits have no fixed days: a day counts for them only when they were done.
 * - Today never breaks a streak: the day is not over yet.
 */

export function scheduleOn(habit: Habit, date: DateKey): Schedule {
  for (const past of habit.schedule_history) if (date < past.until) return past;
  return { active: habit.is_active, frequency: habit.frequency, weekdays: habit.weekdays, weekly_target: habit.weekly_target };
}

export function isPlanned(habit: Habit, date: DateKey): boolean {
  if (date < habit.start_date) return false;
  const s = scheduleOn(habit, date);
  if (!s.active || s.frequency === 'weekly') return false;
  return s.frequency === 'daily' || s.weekdays.includes(weekdayOf(date));
}

export function isDone(completions: Completions, habitId: string, date: DateKey): boolean {
  const m = completions[habitId]?.[date];
  return m !== undefined && m[0] >= m[1];
}

export interface DaySummary {
  date: DateKey;
  done: number;
  total: number;
  /** 0–100 */
  percent: number;
}

export const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

export function daySummary(habits: Habit[], completions: Completions, date: DateKey): DaySummary {
  let done = 0;
  let total = 0;
  for (const h of habits) {
    if (isDone(completions, h.id, date)) {
      done++;
      total++;
    } else if (isPlanned(h, date)) {
      total++;
    }
  }
  return { date, done, total, percent: percent(done, total) };
}

/** Days of the current week (Monday … date) on which the habit was done. */
export function weekDone(completions: Completions, habitId: string, date: DateKey): number {
  const monday = startOfWeek(date);
  return range(monday, weekdayOf(date)).filter((d) => isDone(completions, habitId, d)).length;
}

export interface Streak {
  current: number;
  best: number;
  unit: 'kun' | 'hafta';
}

/** 'skip' neither extends nor breaks a streak. */
function streakOf(states: ('hit' | 'miss' | 'skip')[]): { current: number; best: number } {
  let run = 0;
  let best = 0;
  for (const s of states) {
    if (s === 'hit') best = Math.max(best, ++run);
    else if (s === 'miss') run = 0;
  }
  return { current: run, best };
}

/** First day with any data: planned start or an earlier recorded completion. */
function firstDay(habits: Habit[], completions: Completions, today: DateKey): DateKey {
  let first = today;
  for (const h of habits) {
    if (h.start_date < first) first = h.start_date;
    for (const d in completions[h.id]) if (d < first) first = d;
  }
  return first;
}

export function habitStreak(habit: Habit, completions: Completions, today: DateKey): Streak {
  const first = firstDay([habit], completions, today);
  if (habit.frequency !== 'weekly') {
    const states = range(first, diffDays(first, today) + 1).map((d) =>
      isDone(completions, habit.id, d) ? 'hit' : !isPlanned(habit, d) || d === today ? 'skip' : 'miss',
    );
    return { ...streakOf(states), unit: 'kun' };
  }
  const states: ('hit' | 'miss' | 'skip')[] = [];
  for (let monday = startOfWeek(first); monday <= today; monday = addDays(monday, 7)) {
    const days = range(monday, 7);
    const done = days.filter((d) => isDone(completions, habit.id, d)).length;
    const quota = weekQuota(habit, days);
    states.push(quota > 0 && done >= quota ? 'hit' : quota === 0 || days[6] >= today ? 'skip' : 'miss');
  }
  return { ...streakOf(states), unit: 'hafta' };
}

function weekQuota(habit: Habit, days: DateKey[]): number {
  const s = scheduleOn(habit, days[6]);
  if (!s.active) return 0;
  if (s.frequency !== 'weekly') return days.filter((d) => isPlanned(habit, d)).length;
  return Math.min(s.weekly_target, days.filter((d) => d >= habit.start_date).length);
}

/** This week's result for one habit, up to today. */
export function habitWeekPercent(habit: Habit, completions: Completions, today: DateKey): number {
  const done = weekDone(completions, habit.id, today);
  if (habit.frequency === 'weekly') return Math.min(100, percent(done, weekQuota(habit, range(startOfWeek(today), 7))));
  const planned = range(startOfWeek(today), weekdayOf(today)).filter((d) => isPlanned(habit, d) || isDone(completions, habit.id, d));
  return percent(done, planned.length);
}

export interface Overview {
  days: Map<DateKey, DaySummary>;
  firstDay: DateKey;
  totalDone: number;
  rate: number;
  currentStreak: number;
  bestStreak: number;
  activeHabits: number;
}

export function overview(habits: Habit[], completions: Completions, today: DateKey): Overview {
  const first = firstDay(habits, completions, today);
  const list = range(first, diffDays(first, today) + 1).map((d) => daySummary(habits, completions, d));
  const sums = sum(list);
  const { current, best } = streakOf(
    list.map((d) => (d.done > 0 ? 'hit' : d.total === 0 || d.date === today ? 'skip' : 'miss')),
  );
  return {
    days: new Map(list.map((d) => [d.date, d])),
    firstDay: first,
    totalDone: sums.done,
    rate: percent(sums.done, sums.total),
    currentStreak: current,
    bestStreak: best,
    activeHabits: habits.filter((h) => h.is_active).length,
  };
}

function sum(days: DaySummary[]) {
  return days.reduce((a, d) => ({ done: a.done + d.done, total: a.total + d.total }), { done: 0, total: 0 });
}

export const summaryFor = (o: Overview, date: DateKey): DaySummary => o.days.get(date) ?? { date, done: 0, total: 0, percent: 0 };

export function periodStats(o: Overview, dates: DateKey[]) {
  const days = dates.map((d) => summaryFor(o, d));
  const { done, total } = sum(days);
  return { days, done, total, rate: percent(done, total) };
}

export function monthStats(o: Overview, month: string) {
  const period = periodStats(o, range(`${month}-01`, daysInMonth(month)));
  const byWeekday = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  for (const d of period.days) {
    const w = byWeekday[weekdayOf(d.date) - 1];
    w.done += d.done;
    w.total += d.total;
  }
  const best = byWeekday
    .map((w, i) => ({ weekday: i + 1, done: w.done, rate: percent(w.done, w.total) }))
    .filter((w) => w.done > 0)
    .sort((a, b) => b.rate - a.rate || b.done - a.done)
    .slice(0, 3);
  return { ...period, best };
}
