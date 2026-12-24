import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light' | 'system';
const KEY = 'habit.theme';
const light = matchMedia('(prefers-color-scheme: light)');
const listeners = new Set<() => void>();

const read = (): Theme => {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'system' ? t : 'dark';
};

export function applyTheme() {
  const t = read();
  const resolved = t === 'system' ? (light.matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', resolved === 'light' ? '#f5f5f7' : '#080808');
}
light.addEventListener('change', applyTheme);

export function setTheme(t: Theme) {
  localStorage.setItem(KEY, t);
  applyTheme();
  listeners.forEach((l) => l());
}
export const useTheme = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, read);
