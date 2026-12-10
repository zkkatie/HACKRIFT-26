// Alter service worker: makes repeat visits fast and lets the app run with no internet.
//
// - Tracking models and wasm (/mediapipe/, ~19 MB), the speech model and runtime (/models/, /ort/) and the
//   voice worklet: cache-first. Downloaded once,
//   then loaded from this device. These files are not renamed when they change, so bump VERSION
//   whenever a model file is replaced.
// - Built app files (/assets/, names include a content hash): cache-first.
// - Pages: network-first, falling back to the cached copy when offline (production build only).
// Nothing here sends data anywhere; it only keeps copies of the app's own files.
// v2: drops copies of the app's page that v1 saved in place of missing speech model files.
// v3: drops app code that matched "/voice/" by accident (src/voice/ in dev) and was frozen at an old version.
const VERSION = 'v3';
const MODELS = `mirrorpet-models-${VERSION}`;
const APP = `mirrorpet-app-${VERSION}`;
const shell = new URL(self.location.href).searchParams.get('shell') === '1';

const root = () => new URL('./', self.registration.scope).href;

// On install, save the main page and the files it links to. The first visit loads them before this worker
// exists, so without this the app could not open offline.
self.addEventListener('install', event => {
  self.skipWaiting();
  if (!shell) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(APP);
      const res = await fetch(root(), { cache: 'no-cache' });
      if (!res.ok) return;
      const html = await res.clone().text();
      await cache.put(root(), res);
      const files = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map(m => new URL(m[1], root()).href);
      await cache.addAll(files);
    } catch { /* offline at install time: the normal caching below still fills in later */ }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![MODELS, APP].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  // A missing model file comes back as the app's page (single-page fallback): never keep that as a model.
  const isPage = (res.headers.get('content-type') ?? '').includes('text/html');
  if (res.ok && res.status === 200 && !isPage) cache.put(request, res.clone());
  return res;
}

async function networkFirst(request) {
  const cache = await caches.open(APP);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || (await cache.match(root())) || Response.error();
  }
}

// Daily reminder tapped (P5): bring Alter forward on its check-in, or open it there if it's closed.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const [win] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (win) { await win.focus(); win.postMessage({ type: 'mirrorpet:open-checkin' }); }
    else await self.clients.openWindow(event.notification.data?.url || root());
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Only these top-level folders. Matching anywhere in the path also caught the app's own code in
  // dev (/src/voice/...), which then never updated.
  const base = new URL(self.registration.scope).pathname;
  if (['mediapipe/', 'voice/', 'models/', 'ort/'].some(dir => url.pathname.startsWith(base + dir))) {
    event.respondWith(cacheFirst(MODELS, req));
  } else if (shell && url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(APP, req));
  } else if (shell && req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
  }
});
