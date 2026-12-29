/*
 * CHESS SERVICE WORKER  (chess-sw.js)
 *
 * - Network first for HTML, JS and CSS; cache first for images and other assets.
 * - Waits for the player to click New game before activating an update.
 * - Animations have their own cache and are downloaded again only when PUG_VERSION changes.
 * - Removes obsolete Chess caches only.
 */

// Change VERSION for every release. Replaced an animation? Change PUG_VERSION and VERSION.
const VERSION = 'chess-3d-v13.1';
const CACHE_NAME = `chess-3d-${VERSION}`;
const PUG_CACHE = 'chess-3d-pugs-v1';   // this is the PUG_VERSION - change when new pugs are added

// Essential resources relative to the Chess HTML directory.
const CORE_ASSETS = [
  './',
  './index.html',
  './online.js',
  '../firebase-chat.js',
  './chess-boards.js',
  './three.min.js',
  './chess.js',
  './chess-polish.js',
  './chess.ico',
  '../theme.js',
  '../theme.css',
  './chess-2d3d.js',
  '../confetti.js',
  '../sudoku_email_icon.png'
];

const PUGS = [
  '../dancing_pug.webp',
  '../win_dancer.webp',
  '../win_fireworks.webp',
  '../win_panda.webp'
];

function keyFor(url) {
  const normalized = new URL(url);
  normalized.search = '';
  normalized.hash = '';
  return normalized.href;
}

const fullUrl = asset => new URL(asset, self.registration.scope).href;

function isSuccessful(response) {
  return response && response.ok && response.type !== 'opaque';
}

async function saveResponse(cache, request, response) {
  if (!isSuccessful(response)) return;
  await cache.put(keyFor(request.url), response.clone());
}

const offline = (text, status) => new Response(text, {
  status,
  statusText: 'Offline',
  headers: { 'Content-Type': 'text/plain; charset=utf-8' }
});

// INSTALL (no skipWaiting: the New game button controls activation)
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const download = async (store, asset) => {
      const url = fullUrl(asset);
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (!isSuccessful(response)) {
        throw new Error(`Failed to cache Chess resource: ${asset} (${response.status})`);
      }
      await store.put(keyFor(url), response);
    };

    try {
      for (const asset of CORE_ASSETS) await download(cache, asset);
    } catch (error) {
      await caches.delete(CACHE_NAME);   // remove the incomplete cache
      throw error;
    }

    // Animations are optional and downloaded only if not already stored.
    const pugs = await caches.open(PUG_CACHE);
    for (const asset of PUGS) {
      if (await pugs.match(keyFor(fullUrl(asset)))) continue;
      await download(pugs, asset).catch(() => {});
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// ACTIVATE: delete only obsolete Chess caches
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(n => n.startsWith('chess-3d-') && n !== CACHE_NAME && n !== PUG_CACHE)
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (!['document', 'script', 'style', 'image', 'font', ''].includes(request.destination)) return;

  const cacheKey = keyFor(request.url);

  // HTML: network first 
  /*if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (isSuccessful(response)) await saveResponse(cache, request, response);
        return response;
      } catch (error) {
        const cachedPage = await cache.match(cacheKey);
        if (cachedPage) return cachedPage;

        // fall back to any previously cached HTML page
        for (const cachedRequest of await cache.keys()) {
          const cached = await cache.match(cachedRequest);
          if (cached && cached.headers.get('content-type')?.includes('text/html')) return cached;
        }
        return offline('Chess is unavailable offline. Please reconnect and reload the page.', 503);
      }
    })());
    return;
  }

  // JavaScript and CSS: network first
  if (request.destination === 'script' || request.destination === 'style') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(new Request(request, { cache: 'no-cache' }));
        if (isSuccessful(response)) await saveResponse(cache, request, response);
        return response;
      } catch (error) {
        const cached = await cache.match(cacheKey);
        return cached || offline('Chess code is unavailable offline.', 504);
      }
    })());
    return;
  }*/

  // Images and other assets: cache first
  event.respondWith((async () => {
    const isPug = PUGS.some(p => keyFor(fullUrl(p)) === cacheKey);
    const cache = await caches.open(isPug ? PUG_CACHE : CACHE_NAME);
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (isSuccessful(response)) await saveResponse(cache, request, response);
      return response;
    } catch (error) {
      return offline('This Chess resource is unavailable offline.', 504);
    }
  })());
});
