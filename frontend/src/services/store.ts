import { useSyncExternalStore } from 'react';
import type { Completions, CustomReminder, Finance, Goal, Habit, NotificationSettings, Prayers, Snapshot, User } from '../types';
import { EMPTY_FINANCE } from '../utils/finance';
import { NO_PRAYERS } from '../utils/prayer';
import { api, ApiError } from './api';
import { kvDelete, kvGet, kvSet, outboxAdd, outboxDelete, outboxList, type QueuedOp } from './db';
import { BACKEND } from './config';
import { toast } from './toast';

/*
 * Local-first state.
 *
 * Every change is applied to memory at once, saved to IndexedDB, and put in an outbox that is
 * replayed to the server in order. All queued requests are idempotent (client-made ids, absolute
 * values), so sending one twice after a lost connection is harmless.
 */

export interface Data {
  user: User;
  habits: Habit[];
  completions: Completions;
  goals: Goal[];
  /** local version only; the PHP API does not store it */
  finance: Finance;
  /** local version only */
  reminders: CustomReminder[];
  /** local version only */
  prayers: Prayers;
  notifications: NotificationSettings;
}

export interface State {
  phase: 'boot' | 'guest' | 'ready';
  /** null while the very first download is running */
  data: Data | null;
  sync: 'idle' | 'syncing' | 'offline';
  pending: number;
  /** first download failed and there is nothing cached to show */
  loadError: string | null;
}

let state: State = { phase: 'boot', data: null, sync: 'idle', pending: 0, loadError: null };
const listeners = new Set<() => void>();

export const getState = () => state;
export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}
/** For screens that are only rendered once data exists. */
export const useData = <T,>(selector: (d: Data) => T): T => useStore((s) => selector(s.data!));

// ---------- cache ----------

const USER_KEY = 'habit.user';
let userId: number | null = null;
const cacheKey = () => `data:${userId}`;

/** Being written right now. A page that closes in this moment would cancel the write. */
let unsaved: Data | null = null;
const RESCUE = 'habit-unsaved';
/** localStorage is written at once, so it can carry the last change over to the next start. */
function rescue() {
  if (!unsaved) return;
  try {
    localStorage.setItem(RESCUE, JSON.stringify(unsaved));
  } catch {
    /* too large: the normal write usually still succeeds */
  }
}
function rescued(): Data | null {
  try {
    return JSON.parse(localStorage.getItem(RESCUE) ?? 'null');
  } catch {
    return null;
  }
}

let saveTimer: number | undefined;
function saveCache() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushCache, 150);
}
function flushCache() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (userId === null || !state.data) return;
  const data = state.data;
  unsaved = data;
  kvSet(cacheKey(), data).then(
    () => {
      if (unsaved === data) unsaved = null;
      if (!BACKEND) localStorage.removeItem(RESCUE);
      otherTabs?.postMessage('saved');
    },
    () => {
      // With a server this is only a cache; on its own it is the user's only copy.
      if (!BACKEND) toast('Qurilma xotirasiga saqlab bo‘lmadi. Bo‘sh joyni tekshiring.', 'error');
    },
  );
}

// ---------- local mode ----------

const LOCAL_ID = 0;
const otherTabs = !BACKEND && 'BroadcastChannel' in window ? new BroadcastChannel('habit-data') : null;

function emptyData(): Data {
  return {
    user: { id: LOCAL_ID, name: '', email: '', timezone: 'Asia/Tashkent' },
    habits: [],
    completions: {},
    goals: [],
    finance: EMPTY_FINANCE,
    reminders: [],
    prayers: NO_PRAYERS,
    notifications: {
      enabled: false, habits_enabled: true,
      morning_enabled: true, morning_time: '08:00', morning_weekdays: [1, 2, 3, 4, 5, 6, 7],
      evening_enabled: true, evening_time: '21:00', evening_weekdays: [1, 2, 3, 4, 5, 6, 7],
    },
  };
}

async function openLocal() {
  try {
    const last = rescued(); // removed by the next successful write, so it is never older than the saved copy
    const saved = last ?? (await kvGet<Data>(`data:${LOCAL_ID}`));
    userId = LOCAL_ID;
    setState({ phase: 'ready', data: { ...emptyData(), ...saved }, loadError: null });
    if (last) flushCache();
  } catch {
    // Never start empty after a failed read: the next save would overwrite the real data.
    setState({ phase: 'ready', data: null, loadError: 'Qurilma xotirasini o‘qib bo‘lmadi. Ilovani yopib, qayta oching.' });
  }
}

function bootLocal() {
  void openLocal();
  // Ask the browser not to clear the data when the phone runs low on space.
  void navigator.storage?.persist?.().catch(() => {});
  otherTabs?.addEventListener('message', () => void openLocal());
  window.addEventListener('pagehide', rescue);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && saveTimer !== undefined) flushCache();
  });
}

/** Replaces habits, history, goals and finance (restore, reset). */
export function replaceLocal(patch: Partial<Data>) {
  setState({ data: { ...state.data!, ...patch } });
  flushCache();
}

function fromSnapshot(s: Snapshot): Data {
  const completions: Completions = {};
  for (const [id, date, count, target] of s.completions) (completions[id] ??= {})[date] = [count, target];
  return { user: s.user, habits: s.habits, completions, goals: s.goals, finance: EMPTY_FINANCE, reminders: [], prayers: NO_PRAYERS, notifications: s.notifications };
}

// ---------- changes ----------

/** Bumped on every local change, so a slower download never overwrites a newer tap. */
let revision = 0;
let writes: Promise<unknown> = Promise.resolve();

export function mutate(patch: Partial<Data>, ...ops: Pick<QueuedOp, 'method' | 'path' | 'body'>[]) {
  if (!state.data || userId === null) return;
  if (!BACKEND) {
    setState({ data: { ...state.data, ...patch } });
    // Written at once, not debounced: a phone may kill the app right after a tap.
    flushCache();
    return;
  }
  const owner = userId;
  revision++;
  setState({ data: { ...state.data, ...patch }, pending: state.pending + ops.length });
  saveCache();
  // One chain keeps the queue in the order the user acted.
  writes = writes
    .then(async () => {
      for (const op of ops) await outboxAdd({ userId: owner, ...op });
    })
    .catch(() => toast('Qurilma xotirasiga saqlab bo‘lmadi. Bo‘sh joyni tekshiring.', 'error'))
    .then(() => void synchronize());
}

/** Replace everything with a fresh server snapshot (import, sign-in). */
export function applySnapshot(s: Snapshot) {
  setState({ data: fromSnapshot(s), loadError: null });
  saveCache();
}

// ---------- synchronisation ----------

let running: Promise<void> | null = null;
let again = false;
let wantDownload = false;
let retryTimer: number | undefined;
let retryDelay = 2000;

/** Sends queued changes; with download=true also refreshes from the server afterwards. */
export function synchronize(download = false): Promise<void> {
  if (!BACKEND) return state.data ? Promise.resolve() : openLocal();
  wantDownload ||= download;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await withLock(syncOnce);
    } while (again);
  })().finally(() => (running = null));
  return running;
}

// Two open tabs must not replay the same queue at once.
const withLock = (fn: () => Promise<void>) => (navigator.locks ? navigator.locks.request('habit-sync', fn) : fn());

async function syncOnce() {
  if (userId === null) return;
  const owner = userId;
  clearTimeout(retryTimer);
  try {
    await writes;
    for (let ops = await outboxList(owner); ops.length > 0; ops = await outboxList(owner)) {
      if (userId !== owner) return;
      setState({ sync: 'syncing', pending: ops.length });
      for (const op of ops) {
        // Only the last value of a repeatedly tapped day matters.
        const superseded = op.path.includes('/completions/') && ops.some((o) => o.key > op.key && o.path === op.path);
        if (!superseded) await send(op);
        await outboxDelete(op.key);
      }
    }
    setState({ pending: 0 });
    if (wantDownload) {
      setState({ sync: 'syncing' });
      const before = revision;
      const snapshot = await api<Snapshot>('GET', '/sync');
      if (userId !== owner) return;
      if (revision !== before) {
        again = true; // the user changed something meanwhile: upload that first, then download again
        return;
      }
      wantDownload = false;
      if (snapshot.user.id !== owner) return signedOut(); // cookie belongs to another account (second tab)
      applySnapshot(snapshot);
      localStorage.setItem(USER_KEY, JSON.stringify(snapshot.user));
    }
    retryDelay = 2000;
    setState({ sync: 'idle' });
  } catch (e) {
    if (userId !== owner) return;
    if (e instanceof ApiError && e.status === 401) {
      signedOut();
      toast('Sessiya muddati tugadi. Hisobingizga qayta kiring.', 'error');
      return;
    }
    setState({ sync: 'offline', loadError: state.data ? null : e instanceof ApiError ? e.message : 'Ma’lumotlarni yuklab bo‘lmadi.' });
    retryTimer = window.setTimeout(() => void synchronize(), retryDelay);
    retryDelay = Math.min(retryDelay * 2, 60_000);
  }
}

async function send(op: QueuedOp) {
  try {
    await api(op.method, op.path, op.body);
  } catch (e) {
    if (e instanceof ApiError && (e.temporary || e.status === 401)) throw e;
    // The server will never accept this one: tell the user and go back to the server's version.
    toast(e instanceof ApiError ? e.message : 'O‘zgarish saqlanmadi.', 'error');
    wantDownload = true;
  }
}

// ---------- session ----------

function signedOut() {
  userId = null;
  localStorage.removeItem(USER_KEY);
  setState({ phase: 'guest', data: null, sync: 'idle', pending: 0, loadError: null });
}

export async function signedIn(user: User) {
  userId = user.id;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  const cached = await kvGet<Data>(cacheKey()).catch(() => undefined);
  if (userId !== user.id) return;
  setState({ phase: 'ready', data: cached ?? null, loadError: null });
  await synchronize(true);
}

/** Forgets this account on the device. The caller has already ended the server session. */
export async function forgetAccount() {
  const id = userId;
  clearTimeout(saveTimer);
  signedOut();
  if (id === null) return;
  await kvDelete(`data:${id}`).catch(() => {});
  await clearOutbox(id);
}
async function clearOutbox(id: number) {
  await writes;
  for (const op of await outboxList(id).catch(() => [])) await outboxDelete(op.key);
}
export async function discardPending() {
  if (userId !== null) await clearOutbox(userId);
  revision++;
  setState({ pending: 0 });
}

export function boot() {
  if (!BACKEND) return bootLocal();
  let known: User | null = null;
  try {
    known = JSON.parse(localStorage.getItem(USER_KEY) ?? 'null');
  } catch {
    /* damaged value: treat as signed out */
  }
  if (known) void signedIn(known);
  else {
    // The cookie may outlive localStorage.
    api<{ user: User }>('GET', '/auth/me').then(
      (r) => signedIn(r.user),
      () => setState({ phase: 'guest' }),
    );
  }
  window.addEventListener('online', () => void synchronize(true));
  window.addEventListener('pagehide', flushCache);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void synchronize(true);
    else if (saveTimer !== undefined) flushCache();
  });
}
