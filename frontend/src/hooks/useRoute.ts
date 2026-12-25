import { useSyncExternalStore } from 'react';

import { BACKEND } from '../services/config';

export type Tab = '/' | '/statistika' | '/maqsadlar' | '/moliya' | '/sozlamalar';
/** Finance has no server part yet, so the version with an account leaves it out. */
const TABS: Tab[] = ['/', '/statistika', '/maqsadlar', ...(BACKEND ? [] : ['/moliya' as const]), '/sozlamalar'];
const CHANGED = 'habit:route';

/** Tabs replace each other, as in a native tab bar, so there is no web-like history to get lost in. */
export function navigate(url: string) {
  history.replaceState(null, '', url);
  window.dispatchEvent(new Event(CHANGED));
}

const subscribe = (l: () => void) => {
  window.addEventListener(CHANGED, l);
  window.addEventListener('popstate', l);
  return () => {
    window.removeEventListener(CHANGED, l);
    window.removeEventListener('popstate', l);
  };
};

export function useRoute(): { tab: Tab; habitId: string | null } {
  const url = useSyncExternalStore(subscribe, () => location.pathname + location.search);
  const { pathname, searchParams } = new URL(url, location.origin);
  return { tab: TABS.find((t) => t === pathname) ?? '/', habitId: searchParams.get('odat') };
}
