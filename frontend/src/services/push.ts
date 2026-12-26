import { useSyncExternalStore } from 'react';
import { api } from './api';
import { BACKEND } from './config';
import { forgetReminders } from './reminders';

export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export type PushStatus =
  | 'unknown'
  /** iPhone Safari tab: push exists only for the installed app */
  | 'needs-install'
  | 'unsupported'
  | 'denied'
  | 'off'
  | 'on';

let status: PushStatus = 'unknown';
const listeners = new Set<() => void>();
function setStatus(s: PushStatus) {
  status = s;
  listeners.forEach((l) => l());
}
export const pushStatus = () => status;
export const usePushStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => status,
  );

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function refreshPushStatus() {
  if (!supported()) return setStatus(isIOS && !isStandalone() ? 'needs-install' : 'unsupported');
  if (Notification.permission === 'denied') return setStatus('denied');
  const sub = Notification.permission === 'granted' ? await currentSubscription() : null;
  setStatus(sub ? 'on' : 'off');
}

/** Tells the server about an existing subscription again (it may have been replaced or cleaned up). */
export async function resendSubscription() {
  if (!BACKEND || !supported() || Notification.permission !== 'granted') return;
  const sub = await currentSubscription();
  if (sub) await api('POST', '/push/subscriptions', sub.toJSON()).catch(() => {});
}

const decodeKey = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sameKey = (a: ArrayBuffer | null, b: Uint8Array) => a !== null && String(new Uint8Array(a)) === String(b);

/** Must be called directly from a tap: iOS shows the permission prompt only then. Returns false if refused. */
export async function enablePush(): Promise<boolean> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    await refreshPushStatus();
    return false;
  }
  const { public_key } = await api<{ public_key: string | null }>('GET', BACKEND ? '/push/key' : '/reminders');
  if (!public_key) throw new Error('Serverda bildirishnomalar hali sozlanmagan.');
  const key = decodeKey(public_key);
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe(); // the server's keys were changed
    sub = null;
  }
  try {
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  } catch {
    throw new Error('Bildirishnoma xizmatiga ulanib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.');
  }
  if (BACKEND) await api('POST', '/push/subscriptions', sub.toJSON());
  setStatus('on');
  return true;
}

export async function disablePush() {
  if (!supported()) return;
  const sub = await currentSubscription();
  if (sub) {
    if (BACKEND) await api('DELETE', '/push/subscriptions', { endpoint: sub.endpoint }).catch(() => {});
    else await forgetReminders(sub.endpoint);
    await sub.unsubscribe();
  }
  await refreshPushStatus();
}

export const subscriptionEndpoint = async () => (supported() ? (await currentSubscription())?.endpoint : undefined);
