import { useSyncExternalStore } from 'react';

export interface ToastItem {
  id: number;
  text: string;
  kind: 'info' | 'error';
  action?: { label: string; run: () => void };
}

let current: ToastItem | null = null;
let nextId = 1;
let timer: number | undefined;
const listeners = new Set<() => void>();

function set(t: ToastItem | null) {
  current = t;
  listeners.forEach((l) => l());
}

export function toast(text: string, kind: ToastItem['kind'] = 'info', action?: ToastItem['action'], sticky = false) {
  clearTimeout(timer);
  set({ id: nextId++, text, kind, action });
  if (!sticky) timer = window.setTimeout(() => set(null), action ? 5000 : 3200);
}
export const dismissToast = () => set(null);

export const useToast = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
  );
