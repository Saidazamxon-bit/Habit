import { useEffect, useState, useSyncExternalStore } from 'react';
import { navigate } from '../hooks/useRoute';
import { toast } from './toast';

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();

/** Android/desktop Chrome only; iPhone has no such prompt and shows the instructions instead. */
export const useInstallPrompt = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => installEvent,
  );

/** True once every file of the app is stored on the phone; the worker becomes ready only after that. */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    navigator.serviceWorker?.ready
      .then(() => caches.match('/'))
      .then((page) => alive && setReady(!!page))
      .catch(() => {});
    return () => void (alive = false);
  }, []);
  return ready;
}

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    listeners.forEach((l) => l());
  });
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'navigate') navigate(e.data.url);
  });

  // Taking over from an older version: the page must be reloaded to match. Not on the very first install.
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  const busy = () => 'sheet' in document.documentElement.dataset;
  const update = (worker: ServiceWorker) => {
    const apply = () => worker.postMessage('skip-waiting');
    // Every change is already saved, so reloading is safe unless a form is open. It is done by
    // itself right after opening or once the app is left; in between, the user decides.
    if (!busy() && (performance.now() < 8000 || document.hidden)) return apply();
    document.addEventListener('visibilitychange', () => document.hidden && !busy() && apply());
    toast('Yangi versiya tayyor.', 'info', { label: 'Yangilash', run: apply }, true);
  };

  navigator.serviceWorker.register('/sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) update(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) update(worker);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }, () => {});
}
