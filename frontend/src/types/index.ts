/** Calendar day in the user's own timezone: YYYY-MM-DD. */
export type DateKey = string;
/** 1 = Monday … 7 = Sunday (ISO). */
export type Weekday = number;

export type Frequency = 'daily' | 'weekdays' | 'weekly';

export interface User {
  id: number;
  name: string;
  email: string;
  timezone: string;
}

export interface Schedule {
  active: boolean;
  frequency: Frequency;
  weekdays: Weekday[];
  weekly_target: number;
}

/** A schedule that was in force before `until` (exclusive). Keeps past statistics true after edits. */
export interface PastSchedule extends Schedule {
  until: DateKey;
}

export interface Habit {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  frequency: Frequency;
  weekdays: Weekday[];
  weekly_target: number;
  target: number;
  start_date: DateKey;
  schedule_history: PastSchedule[];
  position: number;
  is_active: boolean;
  reminder_enabled: boolean;
  reminder_time: string;
  reminder_weekdays: Weekday[];
}

/** [count, target on that day] */
export type Mark = [number, number];
export type Completions = Record<string, Record<DateKey, Mark>>;

export type GoalCategory = 'personal' | 'work' | 'education' | 'health' | 'finance';
export type GoalStatus = 'active' | 'paused' | 'completed';

export interface GoalTask {
  id: string;
  title: string;
  is_completed: boolean;
  position: number;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  start_date: DateKey;
  deadline: DateKey | null;
  progress: number;
  status: GoalStatus;
  tasks: GoalTask[];
}

export interface NotificationSettings {
  enabled: boolean;
  habits_enabled: boolean;
  morning_enabled: boolean;
  morning_time: string;
  morning_weekdays: Weekday[];
  evening_enabled: boolean;
  evening_time: string;
  evening_weekdays: Weekday[];
}

export interface Snapshot {
  user: User;
  habits: Habit[];
  completions: [string, DateKey, number, number][];
  goals: Goal[];
  notifications: NotificationSettings;
}
