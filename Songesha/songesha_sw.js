/* Songesha service worker. Change VERSION for every release. */
const VERSION = 'songesha-v1.8';
const FILES = [
  './songesha.html',
  '../theme.css',
  '../theme.js',
  '../confetti.js',
  '../sudoku_email_icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))
    )
  );
});

/* The New game (Update) button decides when the new version takes over. */
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(
        names
          .filter(name => name.startsWith('songesha-') && name !== VERSION)
          .map(name => caches.delete(name))
      )
    )
    // Deliberately no clients.claim(): existing pages keep their current
    // controller until they navigate or reload.
  );
});

/* Serve this release's cached files first; use the network as a fallback. */
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
