import { useMemo, useSyncExternalStore } from 'react';
import { useToday } from '../hooks/useToday';
import { remindersOf, signature, testReminder, toCalendar, type Reminder } from '../utils/calendar';
import { isIOS } from './push';
import { useData } from './store';

/*
 * The app cannot look into the phone's calendar, so it remembers what it has handed over.
 * From that it tells which reminders still have to be added and which old ones to delete.
 */

interface Sent {
  sig: string;
  title: string;
  time: string;
  /** the user said the file was opened in the calendar; the app itself cannot see that */
  added?: boolean;
}
const KEY = 'habit-calendar';
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
};
const raw = () => localStorage.getItem(KEY) ?? '[]';
function parse(text: string): Sent[] {
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function save(list: Sent[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  listeners.forEach((fn) => fn());
}

export function useCalendar() {
  const habits = useData((d) => d.habits);
  const settings = useData((d) => d.notifications);
  const today = useToday();
  const text = useSyncExternalStore(subscribe, raw);
  return useMemo(() => {
    const all = remindersOf(habits, settings, today);
    const sent = parse(text);
    const known = new Set(sent.map((s) => s.sig));
    const current = new Set(all.map(signature));
    return { all, pending: all.filter((r) => !known.has(signature(r))), unconfirmed: sent.filter((s) => !s.added && current.has(s.sig)), stale: sent.filter((s) => !current.has(s.sig)) };
  }, [habits, settings, today, text]);
}

/** Hands the reminders to the phone. False when the user closed the share sheet. */
export async function sendToCalendar(list: Reminder[]): Promise<boolean> {
  if (!(await handOver(list, 'habit-eslatmalar.ics'))) return false;
  const added = list.map((r) => ({ sig: signature(r), title: r.title, time: r.time }));
  const sigs = new Set(added.map((s) => s.sig));
  save([...parse(raw()).filter((s) => !sigs.has(s.sig)), ...added]);
  return true;
}

export function confirmAdded() {
  save(parse(raw()).map((s) => ({ ...s, added: true })));
}

export const sendTest = () => handOver([testReminder()], 'habit-sinov.ics');

async function handOver(list: Reminder[], name: string): Promise<boolean> {
  const body = toCalendar(list);
  const make = (type: string) => new File([body], name, { type });
  // Installed iPhone apps cannot open or download calendar files, only share them.
  const file = isIOS ? [make('text/calendar'), make('text/plain')].find((f) => navigator.canShare?.({ files: [f] })) : undefined;
  if (file) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      throw new Error('Ulashish oynasi ochilmadi. Qayta urinib ko‘ring.');
    }
  } else {
    const url = URL.createObjectURL(make('text/calendar'));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return true;
}

export function forgetStale(stale: Sent[]) {
  const gone = new Set(stale.map((s) => s.sig));
  save(parse(raw()).filter((s) => !gone.has(s.sig)));
}
