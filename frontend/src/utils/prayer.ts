import type { DateKey, PrayerId, Prayers } from '../types';
import { addDays, daysInMonth, weekdayOf } from './date';
import type { Reminder } from './reminders';

/** One day: [bomdod, quyosh, peshin, asr, shom, xufton], 'HH:MM' */
export type DayTimes = [string, string, string, string, string, string];

/** `at` = place in DayTimes; index 1 is sunrise, when the time of bomdod ends */
export const PRAYERS: { id: PrayerId; label: string; at: number }[] = [
  { id: 'bomdod', label: 'Bomdod', at: 0 },
  { id: 'peshin', label: 'Peshin', at: 2 },
  { id: 'asr', label: 'Asr', at: 3 },
  { id: 'shom', label: 'Shom', at: 4 },
  { id: 'xufton', label: 'Xufton', at: 5 },
];
export const NO_PRAYERS: Prayers = { show: true, notify: false, marks: {} };

/** What AlAdhan answers for one month → our days. Throws on anything doubtful: a wrong time is worse than none. */
export function parseMonth(rows: unknown, month: string): Record<DateKey, DayTimes> {
  const list = (Array.isArray(rows) ? rows : []) as { timings?: Record<string, unknown>; date?: { gregorian?: { date?: unknown } } }[];
  const out: Record<DateKey, DayTimes> = {};
  for (const row of list) {
    const [d, m, y] = String(row.date?.gregorian?.date).split('-');
    const times = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((k) => /^([01]\d|2[0-3]):[0-5]\d/.exec(String(row.timings?.[k]))?.[0] ?? '');
    if (`${y}-${m}` !== month || times.some((t, i) => !t || (i > 0 && t <= times[i - 1]))) throw new Error('prayer times');
    out[`${month}-${d}`] = times as DayTimes;
  }
  if (Object.keys(out).length !== daysInMonth(month)) throw new Error('prayer times');
  return out;
}

/** Andijon's clock, whatever timezone is chosen in the settings. */
export const clockNow = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Date.now());

/** Three weeks ahead, in the user's timezone; renewed every day the app is opened. */
export function prayerReminders(days: Record<DateKey, DayTimes>, today: DateKey, timeZone = 'Asia/Tashkent'): Reminder[] {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' });
  return Array.from({ length: 21 }, (_, i) => addDays(today, i)).flatMap((d) =>
    days[d]
      ? PRAYERS.map((p) => {
          const [date, time] = format.format(new Date(`${d}T${days[d][p.at]}:00+05:00`)).split(' ');
          return { id: `namoz-${p.id}`, title: `${p.label} vaqti kirdi`, text: `Andijon, ${days[d][p.at]}`, time, days: [weekdayOf(date)], start: date, end: date, url: '/' };
        })
      : [],
  );
}

const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);

/** The next prayer and how many minutes are left; after xufton it is tomorrow's bomdod. */
export function nextPrayer(now: string, today?: DayTimes, tomorrow?: DayTimes): { label: string; time: string; left: number } | null {
  if (!today) return null;
  for (const p of PRAYERS) if (today[p.at] > now) return { label: p.label, time: today[p.at], left: minutes(today[p.at]) - minutes(now) };
  return tomorrow ? { label: 'Bomdod', time: tomorrow[0], left: 1440 - minutes(now) + minutes(tomorrow[0]) } : null;
}

export function formatLeft(left: number): string {
  const h = Math.floor(left / 60);
  const m = left % 60;
  return [h > 0 && `${h} soat`, (m > 0 || h === 0) && `${m} daqiqa`].filter(Boolean).join(' ');
}

/** Days in a row with all five; a day still going on does not break it. */
export function prayerStreak(marks: Prayers['marks'], today: DateKey): number {
  const full = (d: DateKey) => marks[d]?.length === PRAYERS.length;
  let day = full(today) ? today : addDays(today, -1);
  let n = 0;
  for (; full(day); day = addDays(day, -1)) n++;
  return n;
}
