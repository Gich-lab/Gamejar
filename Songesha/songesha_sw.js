/* Songesha service worker. Change VERSION for every release. */
const VERSION = 'songesha-v4.3';
const CACHE_PREFIX = 'songesha-';
const FILES = [
  './',
  './index.html',
  '../theme.css',
  '../theme.js',
  '../confetti.js',
  '../sudoku_email_icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(FILES.map(path => new Request(path, { cache: 'reload' }))))
    // Deliberately do not call skipWaiting here. The Update button does that.
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names.filter(name => name.startsWith(CACHE_PREFIX) && name !== VERSION)
             .map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

/* Cache-first keeps the currently installed version in use until activation.
   The newly installed worker has its own separate versioned cache. */
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(VERSION).then(cache =>
      cache.match(request, { ignoreSearch: true }).then(cached => {
        if (cached) return cached;

        return fetch(request).then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            cache.put(request, copy).catch(() => {});
          }
          return response;
        });
      })
    )
  );
});
