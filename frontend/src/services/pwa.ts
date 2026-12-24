import { useSyncExternalStore } from 'react';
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

  const offerUpdate = (worker: ServiceWorker) =>
    toast('Yangi versiya tayyor.', 'info', {
      label: 'Yangilash',
      run: () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        worker.postMessage('skip-waiting');
      },
    }, true);

  navigator.serviceWorker.register('/sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }, () => {});
}
