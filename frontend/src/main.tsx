import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme } from './hooks/useTheme';
import { BACKEND } from './services/config';
import { refreshPushStatus, resendSubscription } from './services/push';
import { watchReminders } from './services/reminders';
import { watchPrayerTimes } from './services/prayer';
import { setupPwa } from './services/pwa';
import { boot, useStore } from './services/store';
import './styles/index.css';
import { useEffect } from 'react';

applyTheme();
setupPwa();
if (!BACKEND) {
  watchReminders();
  watchPrayerTimes();
}
boot();

/** Keeps the push state fresh: the user may change the permission in iOS settings at any time. */
function PushWatcher() {
  const ready = useStore((s) => s.phase === 'ready');
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void refreshPushStatus().catch(() => {});
    };
    refresh();
    if (ready) void resendSubscription().catch(() => {});
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [ready]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PushWatcher />
    <App />
  </StrictMode>,
);
