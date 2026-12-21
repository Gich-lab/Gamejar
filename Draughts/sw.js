/* Draughts service worker.
   To ship an update: change VERSION below and upload. Players see the cyan "New game" button;
   tapping it starts a new game on the new version (same flow as sudoku). */
const VERSION = 'draughts-v3.4';
const CORE = [
  './',
  'index.html',
  '../theme.css',
  '../theme.js',
  '../sudoku_email_icon.png',
  '../dancing_pug.webp',
  '../win_dancer.webp',
  '../win_fireworks.webp',
  '../win_panda.webp'
];

self.addEventListener('install', event => {
  // no skipWaiting here: the new version waits until the player taps the cyan New game button
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      //Promise.all(CORE.map(url => cache.add(url).catch(() => {})))
      Promise.all(CORE.map(url => cache.add(new Request(url, {cache: 'reload'})).catch(() => {})))
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('draughts-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // page itself: network first, so a new version is noticed; cache when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
    );
    return;
  }

 /* // everything else (theme files, wallpapers, pug): cache first, fill the cache as they are used
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});*/

/*only read Draughts' own cache*/  
event.respondWith(
 caches.open(VERSION).then(cache => cache.match(req).then(hit => hit || fetch(req).then(res => {
   if (res.ok) cache.put(req, res.clone());
   return res;
 })))
);
