/* Draughts service worker.
   Changed the game?      change VERSION and upload.
   Changed an animation?  change PUG_VERSION AND VERSION, then upload.
   Players see the cyan "New game" button; tapping it starts a new game on the new version. */
const VERSION = 'draughts-v10.1';
const PUG_VERSION = 'draughts-pugs-v1';   // animations are downloaded again only when this changes, update when new pugs are added

const CORE = [
  './',
  '../firebase-chat.js',
  'draughts-online.js',
  'index.html',
  '../theme.css',
  '../theme.js',
  '../confetti.js',
  '../sudoku_email_icon.png'
];

const PUGS = [
  '../dancing_pug.webp',
  '../win_dancer.webp',
  '../win_fireworks.webp',
  '../win_panda.webp'
];
const PUG_URLS = PUGS.map(p => new URL(p, self.location).href);

const fresh = url => new Request(url, { cache: 'reload' });   // skip the browser's old copy

self.addEventListener('install', event => {
  // no skipWaiting here: the new version waits until the player taps the cyan New game button
  event.waitUntil((async () => {
    const core = await caches.open(VERSION);
    await core.addAll(CORE.map(fresh));   // all files, or the install fails and retries later
    // await Promise.all(CORE.map(url => core.add(fresh(url)).catch(() => {})));

    const pugs = await caches.open(PUG_VERSION);
    await Promise.all(PUG_URLS.map(async url => {
      if (await pugs.match(url)) return;          // already stored: no download
      await pugs.add(fresh(url)).catch(() => {});
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith('draughts-') && k !== VERSION && k !== PUG_VERSION)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // page itself: installed version first, network only if it isn't cached
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(VERSION).then(c =>
        c.match(req, { ignoreSearch: true }).then(hit =>
          hit || fetch(req).catch(() => c.match('index.html'))))
    );
    return;
  }

  // everything else: cache first, from Draughts' own caches only
  const name = PUG_URLS.includes(req.url) ? PUG_VERSION : VERSION;
  event.respondWith(
    caches.open(name).then(cache => cache.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })))
  );
});
