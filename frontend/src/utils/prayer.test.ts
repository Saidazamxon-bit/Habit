import { expect, it } from 'vitest';
import type { PrayerId } from '../types';
import { parseBackup } from './backup';
import { type DayTimes, formatLeft, nextPrayer, parseMonth, prayerReminders, prayerStreak } from './prayer';

const day: DayTimes = ['06:10', '07:40', '12:20', '15:05', '16:50', '18:10'];
const all: PrayerId[] = ['bomdod', 'peshin', 'asr', 'shom', 'xufton'];

it('finds the next prayer, skipping sunrise', () => {
  expect(nextPrayer('06:10', day)).toEqual({ label: 'Peshin', time: '12:20', left: 370 });
  expect(nextPrayer('05:00', day)?.label).toBe('Bomdod');
});
it('goes on to tomorrow after xufton', () => {
  expect(nextPrayer('23:00', day, day)).toEqual({ label: 'Bomdod', time: '06:10', left: 430 });
  expect(nextPrayer('23:00', day)).toBeNull();
  expect(nextPrayer('23:00')).toBeNull();
});
it('writes the remaining time', () => {
  expect([formatLeft(370), formatLeft(60), formatLeft(5)]).toEqual(['6 soat 10 daqiqa', '1 soat', '5 daqiqa']);
});
it('counts full days; an unfinished today does not break the streak', () => {
  const marks = { '2026-12-23': all, '2026-12-24': all, '2026-12-25': all, '2026-12-26': ['bomdod' as const] };
  expect(prayerStreak(marks, '2026-12-26')).toBe(3);
  expect(prayerStreak({ ...marks, '2026-12-26': all }, '2026-12-26')).toBe(4);
  expect(prayerStreak(marks, '2026-12-28')).toBe(0);
});
it('restores marks from a backup and rejects unknown ones', () => {
  const file = (marks: unknown) => ({ app: 'HABIT', version: 1, prayers: { show: true, notify: true, marks } });
  expect(parseBackup(file({ '2026-12-26': ['asr'] })).prayers?.marks).toEqual({ '2026-12-26': ['asr'] });
  expect(() => parseBackup(file({ '2026-12-26': ['x'] }))).toThrow();
  expect(parseBackup({ app: 'HABIT', version: 1 }).prayers).toBeUndefined();
});

const answer = () => Array.from({ length: 31 }, (_, i) => ({
  timings: { Fajr: '06:09 (+05)', Sunrise: '07:34 (+05)', Dhuhr: '12:16 (+05)', Asr: '15:09 (+05)', Sunset: '16:51 (+05)', Maghrib: '16:51 (+05)', Isha: '18:12 (+05)' },
  date: { gregorian: { date: `${String(i + 1).padStart(2, '0')}-12-2026` } },
}));
it('reads a month and refuses doubtful answers', () => {
  expect(parseMonth(answer(), '2026-12')['2026-12-26']).toEqual(['06:09', '07:34', '12:16', '15:09', '16:51', '18:12']);
  expect(() => parseMonth(answer().slice(1), '2026-12')).toThrow();
  expect(() => parseMonth(answer(), '2026-11')).toThrow();
  expect(() => parseMonth({ error: 1 }, '2026-12')).toThrow();
  const bad = answer();
  bad[4].timings.Asr = '11:00';
  expect(() => parseMonth(bad, '2026-12')).toThrow();
});
it('makes one single-day reminder per prayer', () => {
  const list = prayerReminders({ '2026-12-26': day }, '2026-12-26');
  expect(list).toHaveLength(5);
  expect(list[2]).toMatchObject({ time: '15:05', days: [6], start: '2026-12-26', end: '2026-12-26' });
  expect(prayerReminders({ '2026-12-26': day }, '2026-12-26', 'Asia/Seoul')[4]).toMatchObject({ time: '22:10' });
});
