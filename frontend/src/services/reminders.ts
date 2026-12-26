import { useSyncExternalStore } from 'react';
import { remindersOf } from '../utils/reminders';
import { prayerReminders } from '../utils/prayer';
import { currentDate } from './actions';
import { onPrayerTimes, prayerDays } from './prayer';
import { api, ApiError } from './api';
import { currentSubscription } from './push';
import { getState, subscribe as onData } from './store';

/*
 * Local version: the data stays on the phone, but a phone cannot wake a web app up by itself.
 * So the reminders (name, time, days) and the push address go to a small server that sends them on time.
 * This file keeps that copy equal to what is set here, also after changes made without internet.
 */

export type ReminderSync = 'saved' | 'saving' | 'waiting';
let status: ReminderSync = 'saved';
const listeners = new Set<() => void>();
function setStatus(s: ReminderSync) {
  if (s === status) return;
  status = s;
  listeners.forEach((l) => l());
}
export const useReminderSync = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => status,
  );

const KEY = 'habit-push';
/** Sent again after this time even if unchanged, in case the server lost its copy. */
const REFRESH = 3 * 86_400_000;

function lastSent(): { body: string; at: number } | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

async function wanted(): Promise<string | null> {
  const { data } = getState();
  if (!data?.notifications.enabled || !('Notification' in window) || Notification.permission !== 'granted') return null;
  const subscription = await currentSubscription();
  if (!subscription) return null;
  return JSON.stringify({ subscription, timezone: data.user.timezone, reminders: [...remindersOf(data.habits, data.notifications, data.reminders), ...(data.prayers.notify ? prayerReminders(prayerDays(), currentDate(), data.user.timezone) : [])] });
}

let running: Promise<void> | null = null;
let again = false;
let retry: number | undefined;

/** Resolves once the server has the current reminders; throws if it could not be reached. */
export function sendReminders(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  clearTimeout(retry);
  running = (async () => {
    do {
      again = false;
      const body = await wanted();
      if (body === null) break;
      const last = lastSent();
      if (last?.body === body && Date.now() - last.at < REFRESH) continue;
      setStatus('saving');
      await api('PUT', '/reminders', JSON.parse(body));
      localStorage.setItem(KEY, JSON.stringify({ body, at: Date.now() }));
    } while (again);
    setStatus('saved');
  })()
    .catch((e) => {
      setStatus('waiting');
      if (!(e instanceof ApiError) || e.temporary) retry = window.setTimeout(quietly, 60_000);
      throw e;
    })
    .finally(() => (running = null));
  return running;
}
const quietly = () => void sendReminders().catch(() => {});

export async function forgetReminders(endpoint: string) {
  localStorage.removeItem(KEY);
  clearTimeout(retry);
  setStatus('saved');
  await api('DELETE', '/reminders', { endpoint }).catch(() => {});
}

export async function testReminder() {
  await sendReminders();
  const sub = await currentSubscription();
  try {
    await api('POST', '/reminders', { endpoint: sub?.endpoint });
  } catch (e) {
    // The server does not know this phone (any more): the next attempt must send everything again.
    if (e instanceof ApiError && (e.status === 404 || e.status === 410)) localStorage.removeItem(KEY);
    throw e;
  }
}

export function watchReminders() {
  let seen: unknown[] = [];
  let timer: number | undefined;
  onData(() => {
    const d = getState().data;
    const now = [d?.habits, d?.notifications, d?.reminders, d?.prayers.notify, d?.user];
    if (now.every((v, i) => v === seen[i])) return;
    seen = now;
    // The time wheel reports every step it passes.
    clearTimeout(timer);
    timer = window.setTimeout(quietly, 1200);
  });
  onPrayerTimes(quietly);
  // Prayer reminders move on with the days; sends only if the list has changed.
  setInterval(quietly, 30 * 60_000);
  window.addEventListener('online', quietly);
  document.addEventListener('visibilitychange', () => {
    // Leaving right after a change: send now, the timer would be frozen together with the app.
    clearTimeout(timer);
    quietly();
  });
}
