import type { DateKey, Goal, GoalCategory } from '../types';
import { diffDays } from './date';

export const CATEGORIES: Record<GoalCategory, string> = {
  personal: 'Shaxsiy rivojlanish',
  work: 'Ish va biznes',
  education: 'Ta’lim',
  health: 'Sog‘liq',
  finance: 'Moliya',
};

/** Same rule as Goal::recalculate() on the server. */
export function normalizeGoal(goal: Goal): Goal {
  const total = goal.tasks.length;
  const progress = total ? Math.round((100 * goal.tasks.filter((t) => t.is_completed).length) / total) : goal.progress;
  const status = progress === 100 ? 'completed' : goal.status === 'completed' ? 'active' : goal.status;
  return { ...goal, progress, status };
}

export function deadlineLabel(goal: Goal, today: DateKey): { text: string; late: boolean } | null {
  if (!goal.deadline || goal.status === 'completed') return null;
  const left = diffDays(today, goal.deadline);
  if (left < 0) return { text: `${-left} kun kechikdi`, late: true };
  if (left === 0) return { text: 'Bugun oxirgi kun', late: false };
  return { text: `${left} kun qoldi`, late: false };
}
