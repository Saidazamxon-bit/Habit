import { useSyncExternalStore } from 'react';
import type { DateKey } from '../types';
import { addMonths } from '../utils/date';
import { type DayTimes, parseMonth } from '../utils/prayer';
import { kvGet, kvSet } from './db';
import { currentDate } from './actions';
import { getState, subscribe as onData } from './store';

/*
 * Prayer times of Andijon from AlAdhan's open API, asked by the phone itself; nothing about the user is sent.
 * This and the next month are kept on the phone, so they are there offline.
 *
 * Bomdod and xufton at 15°, asr by the Hanafi school. `tune` (minutes, order: imsak, fajr, sunrise, dhuhr,
 * asr, maghrib, sunset, isha, midnight) brings it within 2 minutes of the calendar printed in Uzbekistan
 * (compared for all of December 2026).
 */
const PLACE = 'latitude=40.7821&longitude=72.3442&timezonestring=Asia/Tashkent&method=99&methodSettings=15,null,15&school=1&tune=0,-2,1,5,1,2,2,1,0';
async function download(month: string) {
  const [y, m] = month.split('-').map(Number);
  const res = await fetch(`https://api.aladhan.com/v1/calendar/${y}/${m}?${PLACE}`, { signal: AbortSignal.timeout(15_000), referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (!res.ok) throw new Error(`prayer times: ${res.status}`);
  return parseMonth(((await res.json()) as { data?: unknown }).data, month);
}
interface Saved {
  days: Record<DateKey, DayTimes>;
  /** when each month was downloaded */
  at: Record<string, number>;
}
const KEY = 'namoz';
const FRESH = 5 * 86_400_000;

let saved: Saved = { days: {}, at: {} };
let failed = false;
let view = { days: saved.days, failed };
const listeners = new Set<() => void>();
function publish() {
  view = { days: saved.days, failed };
  listeners.forEach((l) => l());
}
export const prayerDays = () => saved.days;
export const onPrayerTimes = (l: () => void) => void listeners.add(l);
export const usePrayerTimes = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => view,
  );

let running: Promise<void> | null = null;
export function loadPrayerTimes(): Promise<void> {
  const data = getState().data;
  if (!data?.prayers.show) return Promise.resolve();
  running ??= (async () => {
    const month = currentDate().slice(0, 7);
    for (const m of [month, addMonths(month, 1)]) {
      if (Date.now() - (saved.at[m] ?? 0) < FRESH) continue;
      const days = await download(m);
      const oldest = addMonths(month, -1);
      saved = {
        days: { ...Object.fromEntries(Object.entries(saved.days).filter(([d]) => d >= oldest)), ...days },
        at: { ...Object.fromEntries(Object.entries(saved.at).filter(([x]) => x >= oldest)), [m]: Date.now() },
      };
      failed = false;
      publish();
      await kvSet(KEY, saved).catch(() => {});
    }
  })()
    .catch(() => {
      failed = true;
      publish();
    })
    .finally(() => (running = null));
  return running;
}

export async function watchPrayerTimes() {
  const old = await kvGet<Saved>(KEY).catch(() => undefined);
  if (old) saved = old;
  publish();
  void loadPrayerTimes();
  let shown = getState().data?.prayers.show;
  onData(() => {
    const now = getState().data?.prayers.show;
    if (now !== shown && now) void loadPrayerTimes();
    shown = now;
  });
  // Also while the app stays open: a new month, and another try after a failure. Asks nothing while the times are fresh.
  setInterval(() => void loadPrayerTimes(), 5 * 60_000);
  window.addEventListener('online', () => void loadPrayerTimes());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void loadPrayerTimes();
  });
}
