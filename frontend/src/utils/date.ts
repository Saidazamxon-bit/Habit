import type { DateKey, Weekday } from '../types';

const DAY = 86_400_000;

export const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const WEEKDAYS = ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba'];
export const WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
export const ALL_DAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Days are plain calendar dates; doing the arithmetic in UTC keeps DST out of it.
const toMs = (key: DateKey) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
const fromMs = (ms: number): DateKey => new Date(ms).toISOString().slice(0, 10);

export const addDays = (key: DateKey, n: number): DateKey => fromMs(toMs(key) + n * DAY);
export const diffDays = (a: DateKey, b: DateKey) => Math.round((toMs(b) - toMs(a)) / DAY);
export const weekdayOf = (key: DateKey): Weekday => new Date(toMs(key)).getUTCDay() || 7;
export const startOfWeek = (key: DateKey): DateKey => addDays(key, 1 - weekdayOf(key));
export const weekOf = (key: DateKey): DateKey[] => range(startOfWeek(key), 7);
export const range = (from: DateKey, count: number): DateKey[] => Array.from({ length: count }, (_, i) => addDays(from, i));

/** Month key: YYYY-MM */
export const monthOf = (key: DateKey) => key.slice(0, 7);
export const daysInMonth = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
export const addMonths = (month: string, n: number) =>
  new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);

const formatters = new Map<string, Intl.DateTimeFormat>();
/** Current date and hour in the given timezone, independent of the phone's own setting. */
export function nowIn(timezone: string, at = new Date()): { date: DateKey; hour: number } {
  let f = formatters.get(timezone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    });
    formatters.set(timezone, f);
  }
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/** "24-dekabr" */
export const formatDay = (key: DateKey) => `${+key.slice(8, 10)}-${MONTHS[+key.slice(5, 7) - 1]}`;
/** "24-dekabr, 2026" */
export const formatFull = (key: DateKey) => `${formatDay(key)}, ${key.slice(0, 4)}`;
/** "Dekabr 2026" */
export const formatMonth = (month: string) => `${capitalize(MONTHS[+month.slice(5, 7) - 1])} ${month.slice(0, 4)}`;
export const formatWeekday = (key: DateKey) => capitalize(WEEKDAYS[weekdayOf(key) - 1]);

export function formatWeekdays(days: Weekday[]): string {
  if (days.length === 7) return 'Har kuni';
  if (days.join() === '1,2,3,4,5') return 'Ish kunlari';
  if (days.join() === '6,7') return 'Dam olish kunlari';
  return days.map((d) => WEEKDAYS_SHORT[d - 1]).join(', ');
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 11) return 'Xayrli tong';
  if (hour >= 11 && hour < 18) return 'Xayrli kun';
  if (hour >= 18 && hour < 23) return 'Xayrli kech';
  return 'Xayrli tun';
}
