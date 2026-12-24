/**
 * The default build is fully local: no account, no server, everything lives in this device's IndexedDB,
 * reminders ring from the phone's calendar.
 * VITE_BACKEND=true builds the version that signs in to the PHP API, syncs and receives push reminders.
 */
export const BACKEND = import.meta.env.VITE_BACKEND === 'true';
