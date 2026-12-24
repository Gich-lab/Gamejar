/* Songesha service worker. Change VERSION for every release. */
const VERSION = 'songesha-v1.4';
const FILES = ['./songesha.html', '../theme.css', '../theme.js', '../confetti.js', '../sudoku_email_icon.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));

/* the New game (Update) button decides when the new version takes over */
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith('songesha-') && n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

/* network first, saved copy when offline */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
});
