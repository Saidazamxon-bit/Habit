/* HABIT service worker. The version and the asset list are filled in at build time (vite.config.ts). */
const CACHE = 'habit-__VERSION__';
const ASSETS = [/* __ASSETS__ */];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('habit-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks for this after the user taps "Yangilash".
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  const key = event.request.mode === 'navigate' ? '/' : event.request;
  // ignoreVary: a host that sends "Vary: Origin" would otherwise make scripts miss the cache when offline
  event.respondWith(caches.match(key, { cacheName: CACHE, ignoreVary: true }).then((hit) => hit || fetch(event.request)));
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    /* iOS requires a visible notification for every push, so fall back to a neutral one */
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'HABIT', {
      body: data.body || 'Bugungi odatlaringizni tekshirib chiqing.',
      icon: '/app-icons/icon-192.png',
      badge: '/app-icons/badge-96.png',
      tag: data.tag || 'habit',
      lang: 'uz',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', location.origin);
  if (url.origin !== location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const client = list[0];
      if (client) {
        client.postMessage({ type: 'navigate', url: url.pathname + url.search });
        return client.focus();
      }
      return self.clients.openWindow(url.href);
    }),
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const key = event.oldSubscription?.options.applicationServerKey;
      const sub = event.newSubscription || (key && (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })));
      if (!sub) return;
      await fetch('/api/push/subscriptions', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Habit-Client': 'web' },
        body: JSON.stringify(sub),
      });
    })(),
  );
});
