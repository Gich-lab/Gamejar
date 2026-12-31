/* Sudoku service worker: this file is run by the browser in the background, separately from the game's page.
   It stores the page, animations and wallpapers on the first visit.
   Changed the game, theme files or a wallpaper?  change VERSION.
   Changed an animation?  change PUG_VERSION AND VERSION. */
const VERSION = 'sudoku-v17.3';
const PUG_VERSION = 'sudoku-pugs-v1';   // animations are downloaded again only when this changes, update it when new pugs are added

// true  = when the game is opened online, quietly fetch a newer copy of the page for next time
// false = never touch the network once files are stored (page updates then arrive only when VERSION changes)
const REFRESH_PAGE = false;

/*cached list*/
const CORE = ['./', 'sudoku.ico', 'theme.css', 'theme.js', 'confetti.js'];

const LANDSCAPE_COUNT = 27;
const PORTRAIT_COUNT  = 12;

const WALLPAPERS = Array.from({ length: LANDSCAPE_COUNT }, (_, i) => 'sudoku_wallpapers/img' + (i + 1) + '.jpg')
  .concat(Array.from({ length: PORTRAIT_COUNT }, (_, i) => 'Sudoku_images_portrait/img' + (i + 1) + '.jpg'));

const PUGS = ['dancing_pug', 'win_dancer', 'win_fireworks', 'win_panda'].map(n => n + '.webp');

// the address without any ?query, so dancing_pug.webp?12345 and dancing_pug.webp are one file
const keyFor = url => {
  const u = new URL(url, self.location);
  u.search = '';
  return u.href;
};
const PUG_KEYS = PUGS.map(keyFor);

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const pugs = await caches.open(PUG_VERSION);
    const save = async (store, path) => {
      const res = await fetch(path, { cache: 'reload' });
      if (!res.ok) throw new Error(path);
      await store.put(keyFor(path), res);
    };
    await Promise.all(CORE.map(p => save(cache, p)));   // all must succeed
    await Promise.all(WALLPAPERS.map(p => save(cache, p).catch(() => {})));   // optional
    await Promise.all(PUGS.map(async p => {
      if (await pugs.match(keyFor(p))) return;          // already stored: no download
      await save(pugs, p).catch(() => {});
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // delete stored copies from older sudoku versions only (leave chess and draughts alone)
    const names = await caches.keys();
    await Promise.all(names
      .filter(n => n.startsWith('sudoku-') && n !== VERSION && n !== PUG_VERSION)
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  // only this site's own files; the Google Sheet request (POST, other domain) is left alone
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const key = keyFor(req.url);
    const cache = await caches.open(PUG_KEYS.includes(key) ? PUG_VERSION : VERSION);
    const stored = await cache.match(key);

    if (stored) {
      // only the page itself may refresh in the background
      if (REFRESH_PAGE && req.mode === 'navigate') {
        fetch(req).then(res => { if (res && res.ok) cache.put(key, res.clone()); }).catch(() => {});
      }
      return stored;   // instant, no network
    }

    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    } catch (e) {
      // offline and not stored: for a page visit, fall back to the game itself
      if (req.mode === 'navigate') {
        const page = await cache.match(keyFor('./'));
        if (page) return page;
      }
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
