import type { DateKey, Habit, NotificationSettings, Weekday } from '../types';
import { addDays, weekdayOf } from './date';

/*
 * Reminders without a server: a web app cannot wake itself up, but the phone's calendar can.
 * Each reminder becomes a repeating event with an alarm.
 */

export interface Reminder {
  id: string;
  title: string;
  text: string;
  time: string;
  days: Weekday[];
  start: DateKey;
  /** rings a single time instead of repeating */
  once?: boolean;
}

export function remindersOf(habits: Habit[], s: NotificationSettings, today: DateKey): Reminder[] {
  const list: Reminder[] = [];
  if (s.morning_enabled) list.push({ id: 'ertalab', title: 'Ertalabki eslatma', text: 'Bugungi odatlaringizni ko‘rib chiqing.', time: s.morning_time, days: s.morning_weekdays, start: today });
  if (s.habits_enabled) {
    for (const h of habits) {
      if (!h.is_active || !h.reminder_enabled) continue;
      const days = h.reminder_weekdays.filter((d) => h.frequency !== 'weekdays' || h.weekdays.includes(d));
      if (days.length) list.push({ id: h.id, title: h.title, text: 'Odat vaqti bo‘ldi.', time: h.reminder_time, days, start: h.start_date > today ? h.start_date : today });
    }
  }
  if (s.evening_enabled) list.push({ id: 'kechqurun', title: 'Kechki xulosa', text: 'Bugungi natijangizni belgilang.', time: s.evening_time, days: s.evening_weekdays, start: today });
  return list;
}

/** Changes whenever the calendar entry would have to change. */
export const signature = (r: Reminder) => JSON.stringify([r.id, r.title, r.time, [...r.days].sort()]);

/** One alarm a few minutes from now, by the phone's own clock, to see that everything is set up. */
export function testReminder(now = new Date()): Reminder {
  const at = new Date(now.getTime() + 5 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  return { id: `sinov-${at.getTime()}`, title: 'Sinov signali', text: 'Eslatmalar ishlayapti.', time: `${pad(at.getHours())}:${pad(at.getMinutes())}`, days: [weekdayOf(start)], start, once: true };
}

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const compact = (s: string) => s.replace(/[-:]/g, '');

/** The format allows at most 75 bytes per line; longer ones continue after CRLF + space. */
function fold(line: string): string {
  let out = '';
  let size = 0;
  for (const ch of line) {
    const bytes = new TextEncoder().encode(ch).length;
    if (size + bytes > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += bytes;
  }
  return out;
}

function uid(r: Reminder): string {
  let h = 5381;
  for (const ch of signature(r)) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0;
  return `${r.id}-${h.toString(36)}@habit`;
}

export function toCalendar(list: Reminder[], now = new Date()): string {
  const stamp = compact(now.toISOString().slice(0, 19)) + 'Z';
  const events = list.flatMap((r) => {
    // The first occurrence must itself match the rule, otherwise calendars add an extra day.
    let first = r.start;
    while (!r.days.includes(weekdayOf(first))) first = addDays(first, 1);
    const byDay = [...r.days].sort().map((d) => DAYS[d - 1]).join(',');
    return [
      'BEGIN:VEVENT',
      `UID:${uid(r)}`,
      `DTSTAMP:${stamp}`,
      // no time zone: rings at this time wherever the phone is
      `DTSTART:${compact(first)}T${compact(r.time)}00`,
      'DURATION:PT5M',
      ...(r.once ? [] : [r.days.length === 7 ? 'RRULE:FREQ=DAILY' : `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`]),
      `SUMMARY:${escape(`HABIT: ${r.title}`)}`,
      `DESCRIPTION:${escape(r.text)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT0S',
      `DESCRIPTION:${escape(`HABIT: ${r.title}`)}`,
      'END:VALARM',
      'END:VEVENT',
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HABIT//UZ', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
