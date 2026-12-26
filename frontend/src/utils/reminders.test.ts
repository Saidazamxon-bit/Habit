import { expect, it } from 'vitest';
import type { NotificationSettings } from '../types';
import { blankHabit } from './habits';
import { remindersOf } from './reminders';

const off: NotificationSettings = {
  enabled: true, habits_enabled: true,
  morning_enabled: false, morning_time: '08:00', morning_weekdays: [1, 2, 3, 4, 5, 6, 7],
  evening_enabled: false, evening_time: '21:00', evening_weekdays: [1, 2, 3, 4, 5, 6, 7],
};
const habit = { ...blankHabit('h', '2026-12-24'), title: 'Kitob', description: 'maxfiy', reminder_enabled: true, reminder_time: '07:05' };

it('rings only on days the habit is planned', () => {
  const h = { ...habit, frequency: 'weekdays' as const, weekdays: [1, 2] };
  expect(remindersOf([{ ...h, reminder_weekdays: [2, 3] }], off, [])[0].days).toEqual([2]);
  expect(remindersOf([{ ...h, reminder_weekdays: [6] }], off, [])).toEqual([]);
});
it('skips paused habits and those switched off', () => {
  expect(remindersOf([{ ...habit, is_active: false }, { ...habit, reminder_enabled: false }], off, [])).toEqual([]);
  expect(remindersOf([habit], { ...off, habits_enabled: false }, [])).toEqual([]);
  expect(remindersOf([], { ...off, morning_enabled: true, evening_enabled: true }, [])).toHaveLength(2);
});
it('includes own reminders that are on', () => {
  const own = { id: 'x', title: 'Suv ich', time: '15:30', days: [1], enabled: true };
  expect(remindersOf([], off, [own, { ...own, id: 'y', enabled: false }]).map((r) => [r.title, r.time])).toEqual([['Suv ich', '15:30']]);
});
it('sends nothing but what the notification needs', () => {
  expect(Object.keys(remindersOf([habit], off, [])[0]).sort()).toEqual(['days', 'id', 'start', 'text', 'time', 'title', 'url']);
});
