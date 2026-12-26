import type { CustomReminder, DateKey, Goal, GoalTask, Habit, NotificationSettings, PrayerId, Prayers, Saving, Snapshot, Transaction, User } from '../types';
import { EMPTY_FINANCE } from '../utils/finance';
import { nowIn } from '../utils/date';
import { normalizeGoal } from '../utils/goals';
import { api } from './api';
import { parseBackup } from '../utils/backup';
import { BACKEND } from './config';
import { applySnapshot, discardPending, forgetAccount, getState, mutate, replaceLocal, setState, synchronize } from './store';

const data = () => getState().data!;
export const newId = () => crypto.randomUUID();
export const currentDate = () => nowIn(data().user.timezone).date;

// ---------- habits ----------

export function setCount(habit: Habit, date: DateKey, count: number) {
  const { completions } = data();
  const days = { ...completions[habit.id] };
  const target = date === currentDate() ? habit.target : (days[date]?.[1] ?? habit.target);
  if (count > 0) days[date] = [count, target];
  else delete days[date];
  mutate(
    { completions: { ...completions, [habit.id]: days } },
    { method: 'PUT', path: `/habits/${habit.id}/completions/${date}`, body: { count, target } },
  );
}

const sameSchedule = (a: Habit, b: Habit) =>
  a.is_active === b.is_active && a.frequency === b.frequency && a.weekly_target === b.weekly_target && a.weekdays.join() === b.weekdays.join();

export function saveHabit(next: Habit) {
  const { habits, completions } = data();
  const today = currentDate();
  const old = habits.find((h) => h.id === next.id);
  if (!old) {
    const habit = { ...next, position: Math.max(-1, ...habits.map((h) => h.position)) + 1 };
    mutate({ habits: [...habits, habit] }, { method: 'PUT', path: `/habits/${habit.id}`, body: habit });
    return;
  }
  // Remember what the schedule was until today, so that past days keep their result.
  if (!sameSchedule(old, next) && old.start_date < today && old.schedule_history.at(-1)?.until !== today) {
    const { is_active: active, frequency, weekdays, weekly_target } = old;
    next = { ...next, schedule_history: [...old.schedule_history, { until: today, active, frequency, weekdays, weekly_target }].slice(-100) };
  }
  mutate({ habits: habits.map((h) => (h.id === next.id ? next : h)) }, { method: 'PUT', path: `/habits/${next.id}`, body: next });
  const mark = completions[next.id]?.[today];
  if (mark && mark[1] !== next.target) setCount(next, today, mark[0]);
}

export function deleteHabit(id: string) {
  const { habits, completions } = data();
  const { [id]: _, ...rest } = completions;
  mutate({ habits: habits.filter((h) => h.id !== id), completions: rest }, { method: 'DELETE', path: `/habits/${id}` });
}

export function reorderHabits(ids: string[]) {
  const byId = new Map(data().habits.map((h) => [h.id, h]));
  const habits = ids.flatMap((id, position) => (byId.has(id) ? [{ ...byId.get(id)!, position }] : []));
  mutate({ habits }, { method: 'PUT', path: '/habits/order', body: { ids } });
}

// ---------- goals ----------

function replaceGoal(goal: Goal): Goal[] {
  const { goals } = data();
  return goals.some((g) => g.id === goal.id) ? goals.map((g) => (g.id === goal.id ? goal : g)) : [...goals, goal];
}

export function saveGoal(goal: Goal) {
  const next = normalizeGoal(goal);
  const { tasks: _, ...body } = next;
  mutate({ goals: replaceGoal(next) }, { method: 'PUT', path: `/goals/${next.id}`, body });
}

export function deleteGoal(id: string) {
  mutate({ goals: data().goals.filter((g) => g.id !== id) }, { method: 'DELETE', path: `/goals/${id}` });
}

export function saveTask(goal: Goal, task: GoalTask) {
  const tasks = goal.tasks.some((t) => t.id === task.id) ? goal.tasks.map((t) => (t.id === task.id ? task : t)) : [...goal.tasks, task];
  mutate(
    { goals: replaceGoal(normalizeGoal({ ...goal, tasks })) },
    { method: 'PUT', path: `/goal-tasks/${task.id}`, body: { ...task, goal_id: goal.id } },
  );
}

export function deleteTask(goal: Goal, id: string) {
  mutate(
    { goals: replaceGoal(normalizeGoal({ ...goal, tasks: goal.tasks.filter((t) => t.id !== id) })) },
    { method: 'DELETE', path: `/goal-tasks/${id}` },
  );
}

// ---------- finance (local version only) ----------

const put = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);

export function saveTransaction(t: Transaction) {
  const { finance } = data();
  mutate({ finance: { ...finance, transactions: put(finance.transactions, t) } });
}
export function deleteTransaction(id: string) {
  const { finance } = data();
  mutate({ finance: { ...finance, transactions: finance.transactions.filter((t) => t.id !== id) } });
}
export function saveSaving(s: Saving) {
  const { finance } = data();
  mutate({ finance: { ...finance, savings: put(finance.savings, s) } });
}
export function deleteSaving(id: string) {
  const { finance } = data();
  mutate({ finance: { ...finance, savings: finance.savings.filter((s) => s.id !== id) } });
}

// ---------- own reminders (local version only) ----------

export const saveReminder = (r: CustomReminder) => mutate({ reminders: put(data().reminders, r) });
export const deleteReminder = (id: string) => mutate({ reminders: data().reminders.filter((r) => r.id !== id) });

// ---------- prayers (local version only) ----------

export const savePrayers = (patch: Partial<Prayers>) => mutate({ prayers: { ...data().prayers, ...patch } });
export function togglePrayer(date: DateKey, id: PrayerId) {
  const { [date]: day = [], ...rest } = data().prayers.marks;
  const next = day.includes(id) ? day.filter((x) => x !== id) : [...day, id];
  savePrayers({ marks: next.length ? { ...rest, [date]: next } : rest });
}

// ---------- settings ----------

export function saveNotifications(patch: Partial<NotificationSettings>) {
  const notifications = { ...data().notifications, ...patch };
  mutate({ notifications }, { method: 'PUT', path: '/notifications/settings', body: notifications });
}

export async function saveProfile(patch: Partial<User> & { password?: string }) {
  if (!BACKEND) return replaceLocal({ user: { ...data().user, ...patch } });
  const { user } = await api<{ user: User }>('PUT', '/profile', { ...data().user, ...patch });
  setState({ data: { ...data(), user } });
  void synchronize(true);
}

// ---------- backup ----------

/** Built from the local copy, so it also works offline and includes unsent changes. */
export function buildBackup() {
  const { habits, completions, goals, finance, reminders, prayers, notifications } = data();
  return {
    app: 'HABIT',
    version: 1,
    exported_at: new Date().toISOString(),
    habits,
    completions: Object.entries(completions).flatMap(([id, days]) => Object.entries(days).map(([d, m]) => [id, d, ...m])),
    goals,
    ...(!BACKEND && { finance, reminders, prayers }),
    notifications,
  };
}

export async function importBackup(backup: unknown) {
  if (!BACKEND) return replaceLocal(parseBackup(backup));
  const snapshot = await api<Snapshot>('POST', '/backup', backup);
  await discardPending();
  applySnapshot(snapshot);
}

export async function resetData() {
  if (!BACKEND) return replaceLocal({ habits: [], completions: {}, goals: [], finance: EMPTY_FINANCE, reminders: [], prayers: { ...data().prayers, marks: {} } });
  await api('DELETE', '/data');
  await discardPending();
  await synchronize(true);
}

export async function logout(endpoint?: string) {
  await api('POST', '/auth/logout', { endpoint });
  await forgetAccount();
}
