import type { CustomReminder, DateKey, Habit, NotificationSettings, Weekday } from '../types';

/** One repeating notification, as the server gets it. Nothing else about the user leaves the phone. */
export interface Reminder {
  id: string;
  title: string;
  text: string;
  time: string;
  days: Weekday[];
  start: DateKey;
  end?: DateKey;
  url: string;
}

const EPOCH = '2026-01-01';

export function remindersOf(habits: Habit[], s: NotificationSettings, custom: CustomReminder[]): Reminder[] {
  const list: Reminder[] = [];
  if (s.morning_enabled) list.push({ id: 'ertalab', title: 'Ertalabki eslatma', text: 'Bugungi odatlaringizni ko‘rib chiqing.', time: s.morning_time, days: s.morning_weekdays, start: EPOCH, url: '/' });
  if (s.habits_enabled) {
    for (const h of habits) {
      if (!h.is_active || !h.reminder_enabled) continue;
      const days = h.reminder_weekdays.filter((d) => h.frequency !== 'weekdays' || h.weekdays.includes(d));
      if (days.length) list.push({ id: h.id, title: h.title, text: 'Odat vaqti bo‘ldi.', time: h.reminder_time, days, start: h.start_date, url: `/?odat=${h.id}` });
    }
  }
  for (const r of custom) if (r.enabled) list.push({ id: r.id, title: r.title, text: 'Eslatma vaqti bo‘ldi.', time: r.time, days: r.days, start: EPOCH, url: '/' });
  if (s.evening_enabled) list.push({ id: 'kechqurun', title: 'Kechki xulosa', text: 'Bugungi natijangizni belgilang.', time: s.evening_time, days: s.evening_weekdays, start: EPOCH, url: '/' });
  return list;
}
