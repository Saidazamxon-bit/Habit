/**
 * The default build is local: no account, everything lives in this device's IndexedDB and works offline.
 * Only the reminders (name, time, days) go to the small push server in /api (see services/reminders.ts).
 * VITE_BACKEND=true builds the version that signs in to the PHP API, syncs and receives push reminders.
 */
export const BACKEND = import.meta.env.VITE_BACKEND === 'true';
