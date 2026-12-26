import { expect, it } from 'vitest';
import type { NotificationSettings } from '../types';
import { remindersOf, signature, testReminder, toCalendar } from './calendar';
import { blankHabit } from './habits';

const today = '2026-12-24'; // Thursday
const off: NotificationSettings = {
  enabled: false, habits_enabled: true,
  morning_enabled: false, morning_time: '08:00', morning_weekdays: [1, 2, 3, 4, 5, 6, 7],
  evening_enabled: false, evening_time: '21:00', evening_weekdays: [1, 2, 3, 4, 5, 6, 7],
};
const habit = { ...blankHabit('h', today), title: 'Kitob, daftar; ruchka', reminder_enabled: true, reminder_time: '07:05' };

it('repeats daily with an alarm', () => {
  const ics = toCalendar(remindersOf([habit], off, today));
  expect(ics).toContain('DTSTART:20261224T070500\r\n');
  expect(ics).toContain('RRULE:FREQ=DAILY\r\n');
  expect(ics).toContain('SUMMARY:HABIT: Kitob\\, daftar\\; ruchka\r\n');
  expect(ics).toContain('TRIGGER:PT0S');
});
it('starts on the first matching weekday', () => {
  const ics = toCalendar(remindersOf([{ ...habit, reminder_weekdays: [3, 1] }], off, today));
  expect(ics).toContain('DTSTART:20261228T070500');
  expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE\r\n');
});
it('rings only on days the habit is planned', () => {
  const h = { ...habit, frequency: 'weekdays' as const, weekdays: [1, 2] };
  expect(remindersOf([{ ...h, reminder_weekdays: [2, 3] }], off, today)[0].days).toEqual([2]);
  expect(remindersOf([{ ...h, reminder_weekdays: [6] }], off, today)).toEqual([]);
});
it('skips paused habits and those switched off', () => {
  expect(remindersOf([{ ...habit, is_active: false }, { ...habit, reminder_enabled: false }], off, today)).toEqual([]);
  expect(remindersOf([habit], { ...off, habits_enabled: false }, today)).toEqual([]);
  expect(remindersOf([], { ...off, morning_enabled: true, evening_enabled: true }, today)).toHaveLength(2);
});
it('folds long lines without splitting characters', () => {
  const title = 'O‘zbekcha '.repeat(8).trim();
  const ics = toCalendar(remindersOf([{ ...habit, title }], off, today));
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics.replaceAll('\r\n ', '')).toContain(`SUMMARY:HABIT: ${title}\r\n`);
});
it('makes a single test alarm, also across midnight', () => {
  const ics = toCalendar([testReminder(new Date(2026, 11, 31, 23, 57))]);
  expect(ics).toContain('DTSTART:20270101T000200');
  expect(ics).not.toContain('RRULE');
});
it('notices a changed time', () => {
  const [a] = remindersOf([habit], off, today);
  expect(signature({ ...a, time: '08:00' })).not.toBe(signature(a));
  expect(signature({ ...a, start: '2027-01-01' })).toBe(signature(a));
});
