import { describe, expect, it } from 'vitest';
import type { Completions, Goal, Habit } from '../types';
import { addDays, addMonths, daysInMonth, formatDay, nowIn, weekOf, weekdayOf } from './date';
import { deadlineLabel, normalizeGoal } from './goals';
import { blankHabit } from './habits';
import { daySummary, habitStreak, habitWeekPercent, monthStats, overview, periodStats } from './stats';

const TODAY = '2026-12-24'; // Thursday
const habit = (id: string, patch: Partial<Habit> = {}): Habit => ({ ...blankHabit(id, '2026-12-14'), title: id, ...patch });
const done = (...dates: string[]) => Object.fromEntries(dates.map((d) => [d, [1, 1] as [number, number]]));

describe('dates', () => {
  it('does calendar arithmetic', () => {
    expect(weekdayOf(TODAY)).toBe(4);
    expect(weekdayOf('2026-12-27')).toBe(7);
    expect(weekOf(TODAY)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(daysInMonth('2028-02')).toBe(29);
    expect(formatDay(TODAY)).toBe('24-dekabr');
  });
  it('uses the chosen timezone, not the device one', () => {
    const at = new Date('2026-12-24T19:30:00Z');
    expect(nowIn('Asia/Tashkent', at)).toEqual({ date: '2026-12-25', hour: 0 });
    expect(nowIn('Europe/London', at)).toEqual({ date: '2026-12-24', hour: 19 });
  });
});

describe('daily progress', () => {
  it('counts only planned habits, plus anything done anyway', () => {
    const habits = [habit('a'), habit('b', { frequency: 'weekdays', weekdays: [1] }), habit('c', { frequency: 'weekly' })];
    expect(daySummary(habits, {}, TODAY)).toMatchObject({ done: 0, total: 1, percent: 0 });
    expect(daySummary(habits, { a: done(TODAY), c: done(TODAY) }, TODAY)).toMatchObject({ done: 2, total: 2, percent: 100 });
    expect(daySummary(habits, {}, '2026-12-13').total).toBe(0); // before start_date
  });
  it('needs the full daily target, as it was on that day', () => {
    const h = habit('a', { target: 8 });
    expect(daySummary([h], { a: { [TODAY]: [7, 8] } }, TODAY).done).toBe(0);
    expect(daySummary([h], { a: { [TODAY]: [8, 8] } }, TODAY).done).toBe(1);
    expect(daySummary([h], { a: { [TODAY]: [1, 1] } }, TODAY).done).toBe(1);
  });
});

describe('streaks', () => {
  it('is not broken by an unfinished today', () => {
    expect(habitStreak(habit('a'), { a: done('2026-12-22', '2026-12-23') }, TODAY)).toEqual({ current: 2, best: 2, unit: 'kun' });
    expect(habitStreak(habit('a'), { a: done('2026-12-14', '2026-12-15', '2026-12-16', '2026-12-22') }, TODAY)).toMatchObject({ current: 0, best: 3 });
  });
  it('skips days that were not planned', () => {
    const h = habit('a', { frequency: 'weekdays', weekdays: [1, 3] });
    expect(habitStreak(h, { a: done('2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23') }, TODAY).current).toBe(4);
  });
  it('counts weeks for weekly goals', () => {
    const h = habit('a', { frequency: 'weekly', weekly_target: 2, start_date: '2026-12-07' });
    const c: Completions = { a: done('2026-12-08', '2026-12-10', '2026-12-15', '2026-12-20', '2026-12-21') };
    expect(habitStreak(h, c, TODAY)).toEqual({ current: 2, best: 2, unit: 'hafta' });
    expect(habitWeekPercent(h, c, TODAY)).toBe(50);
  });
  it('keeps the past when the schedule changes or the habit is paused', () => {
    const h = habit('a', {
      schedule_history: [
        { until: '2026-12-17', active: true, frequency: 'weekdays', weekdays: [1, 2], weekly_target: 3 },
        { until: '2026-12-22', active: false, frequency: 'daily', weekdays: [1, 2, 3, 4, 5, 6, 7], weekly_target: 3 },
      ],
    });
    const c = { a: done('2026-12-14', '2026-12-15', '2026-12-22', '2026-12-23') };
    expect(habitStreak(h, c, TODAY).current).toBe(4);
    expect(overview([h], c, '2026-12-23').rate).toBe(100);
  });
});

describe('overview', () => {
  const habits = [habit('a'), habit('b')];
  const c: Completions = { a: done('2026-12-21', '2026-12-22', '2026-12-23', TODAY), b: done('2026-12-22') };
  const o = overview(habits, c, TODAY);
  it('adds everything up', () => {
    expect(o).toMatchObject({ totalDone: 5, currentStreak: 4, bestStreak: 4, activeHabits: 2, rate: Math.round((5 / 22) * 100) });
    expect(periodStats(o, weekOf(TODAY))).toMatchObject({ done: 5, total: 8, rate: 63 });
    expect(monthStats(o, '2026-12').best[0]).toMatchObject({ weekday: 2, done: 2, rate: 50 });
  });
  it('is all zero for a new user', () => {
    expect(overview([], {}, TODAY)).toMatchObject({ totalDone: 0, rate: 0, currentStreak: 0, bestStreak: 0 });
  });
});

describe('goals', () => {
  const goal: Goal = { id: 'g', title: 'g', description: '', category: 'work', start_date: TODAY, deadline: '2026-12-26', progress: 40, status: 'active', tasks: [] };
  const task = (id: string, is_completed: boolean) => ({ id, title: id, is_completed, position: 0 });
  it('derives progress and status', () => {
    expect(normalizeGoal(goal)).toEqual(goal);
    expect(normalizeGoal({ ...goal, progress: 100 }).status).toBe('completed');
    expect(normalizeGoal({ ...goal, tasks: [task('1', true), task('2', false), task('3', false)] }).progress).toBe(33);
    expect(normalizeGoal({ ...goal, status: 'completed', tasks: [task('1', true), task('2', false)] })).toMatchObject({ progress: 50, status: 'active' });
  });
  it('describes the deadline', () => {
    expect(deadlineLabel(goal, TODAY)).toEqual({ text: '2 kun qoldi', late: false });
    expect(deadlineLabel(goal, '2026-12-28')).toEqual({ text: '2 kun kechikdi', late: true });
  });
});
