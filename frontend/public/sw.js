/* Only public offline resources are cached. Never cache app HTML, API or auth. */
const CACHE_PREFIX = 'memona-public-offline-';
const CACHE_NAME = CACHE_PREFIX + '__MEMONA_OFFLINE_VERSION__';
const OFFLINE_FILES = ['/offline.html', '/pwa/offline.css', '/pwa/offline.js', '/pwa/icon-192.png'];
const NAVIGATIONS = new Set(['/', '/index.html', '/workspace', '/workspace/']);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const path of OFFLINE_FILES) {
      const response = await fetch(new Request(path, { cache: 'no-store', credentials: 'omit', redirect: 'error' }));
      if (!response.ok) throw new Error('Offline resource unavailable');
      await cache.put(path, response);
    }
  })());
  // No skipWaiting: an update must not interrupt an open editor.
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name);
    }
  })());
  // No automatic reload or clients.claim; existing pages keep their lifecycle.
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.search || request.headers.has('Authorization') || request.headers.has('Range')) return;
  if (request.mode === 'navigate' && NAVIGATIONS.has(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match('/offline.html') || Response.error();
    }));
  } else if (OFFLINE_FILES.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(url.pathname) || fetch(request);
    })());
  }
  // All other requests (including errors, downloads, MCP and mutations) go
  // directly to the server. No background sync, queue, or private-data cache.
});
