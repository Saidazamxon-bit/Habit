import type { DateKey, Habit } from '../types';
import { ALL_DAYS, formatWeekdays } from './date';

export const blankHabit = (id: string, today: DateKey): Habit => ({
  id,
  title: '',
  description: '',
  icon: 'target',
  color: '#8955F6',
  frequency: 'daily',
  weekdays: ALL_DAYS,
  weekly_target: 3,
  target: 1,
  start_date: today,
  schedule_history: [],
  position: 0,
  is_active: true,
  reminder_enabled: false,
  reminder_time: '09:00',
  reminder_weekdays: ALL_DAYS,
});

export const TEMPLATES: Pick<Habit, 'title' | 'icon' | 'color' | 'target'>[] = [
  { title: 'Kitob o‘qish', icon: 'book', color: '#8955F6', target: 1 },
  { title: 'Sport bilan shug‘ullanish', icon: 'dumbbell', color: '#B58CFF', target: 1 },
  { title: 'Suv ichish', icon: 'droplets', color: '#5B8DEF', target: 8 },
  { title: 'Erta uyg‘onish', icon: 'sunrise', color: '#D9A24A', target: 1 },
  { title: 'Ingliz tili o‘rganish', icon: 'languages', color: '#46AEB9', target: 1 },
  { title: 'Sayr qilish', icon: 'footprints', color: '#39C98A', target: 1 },
];

export function scheduleLabel(h: Habit): string {
  if (h.frequency === 'daily') return 'Har kuni';
  if (h.frequency === 'weekdays') return formatWeekdays(h.weekdays);
  return `Haftasiga ${h.weekly_target} kun`;
}
