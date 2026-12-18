
/*
 * CHESS SERVICE WORKER
 *
 * File: chess-sw.js
 *
 * Features:
 * - Independent from Sudoku's service worker.
 * - Pre-caches essential Chess resources.
 * - Network-first updates for HTML, JS and CSS.
 * - Cache-first delivery for images and other static assets.
 * - Supports offline access to previously visited pages.
 * - Dynamically caches same-origin resources, including wallpapers.
 * - Waits for the user to click New game before activating an update.
 * - Removes obsolete Chess caches only.
 */

// ============================================
// CONFIGURATION
// ============================================

// Change this version whenever you publish a release.
const VERSION = 'chess-3d-v3.2';

const CACHE_NAME = `chess-3d-${VERSION}`;

// Essential resources relative to the Chess HTML directory.
const CORE_ASSETS = [
  './three.min.js',
  './chess.js',
  './chess-polish.js',
  './chess.ico',
  '../theme.js',
  '../theme.css',
  '../sudoku_email_icon.png'
];

// ============================================
// URL NORMALIZATION
// ============================================

function keyFor(url) {
  const normalized = new URL(url);

  normalized.search = '';
  normalized.hash = '';

  return normalized.href;
}

// ============================================
// CACHE HELPERS
// ============================================

function isSuccessful(response) {
  return response && response.ok && response.type !== 'opaque';
}

async function saveResponse(cache, request, response) {

  if (!isSuccessful(response)) return;

  await cache.put(
    keyFor(request.url),
    response.clone()
  );

}

// ============================================
// INSTALL
// ============================================

self.addEventListener('install', event => {

  event.waitUntil(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      try {

        for (const asset of CORE_ASSETS) {

          const request = new Request(
            new URL(asset, self.registration.scope).href,
            {
              cache: 'reload'
            }
          );

          const response = await fetch(request);

          if (!isSuccessful(response)) {

            throw new Error(
              `Failed to cache Chess resource: ${asset} (${response.status})`
            );

          }

          await cache.put(
            keyFor(request.url),
            response
          );

        }

      } catch (error) {

        // Remove incomplete installation cache.
        await caches.delete(CACHE_NAME);

        throw error;

      }

      // Do not activate automatically.
      // The New game button controls activation.

    })()

  );

});

// ============================================
// MESSAGE HANDLING
// ============================================

self.addEventListener('message', event => {

  if (
    event.data &&
    event.data.type === 'SKIP_WAITING'
  ) {

    self.skipWaiting();

  }

});

// ============================================
// ACTIVATE
// ============================================

self.addEventListener('activate', event => {

  event.waitUntil(

    (async () => {

      const cacheNames = await caches.keys();

      // Delete only obsolete Chess caches.
      await Promise.all(

        cacheNames
          .filter(name =>
            name.startsWith('chess-3d-') &&
            name !== CACHE_NAME
          )
          .map(name => caches.delete(name))

      );

      // Take control of eligible open pages.
      await self.clients.claim();

    })()

  );

});

// ============================================
// FETCH
// ============================================

self.addEventListener('fetch', event => {

  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Only handle resources from this website.
  if (url.origin !== self.location.origin) return;

  // Do not intercept unsupported request destinations.
  if (
    request.destination === 'document' ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'image' ||
    request.destination === 'font' ||
    request.destination === ''
  ) {
    // Supported below.
  } else {
    return;
  }

  const cacheKey = keyFor(request.url);

  // ==========================================
  // HTML NAVIGATION: NETWORK FIRST
  // ==========================================

  if (request.mode === 'navigate') {

    event.respondWith(

      (async () => {

        const cache = await caches.open(CACHE_NAME);

        try {

          const response = await fetch(request);

          if (isSuccessful(response)) {

            await saveResponse(cache, request, response);

          }

          return response;

        } catch (error) {

          const cachedPage = await cache.match(cacheKey);

          if (cachedPage) return cachedPage;

          // Find a previously cached HTML page as fallback.
          const requests = await cache.keys();

          for (const cachedRequest of requests) {

            const cachedResponse = await cache.match(
              cachedRequest
            );

            if (
              cachedResponse &&
              cachedResponse.headers.get('content-type')?.includes('text/html')
            ) {

              return cachedResponse;

            }

          }

          return new Response(
            'Chess is unavailable offline. Please reconnect and reload the page.',
            {
              status: 503,
              statusText: 'Offline',
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );

        }

      })()

    );

    return;

  }

  // ==========================================
  // JAVASCRIPT AND CSS: NETWORK FIRST
  // ==========================================

  const isCode =
    request.destination === 'script' ||
    request.destination === 'style';

  if (isCode) {

    event.respondWith(

      (async () => {

        const cache = await caches.open(CACHE_NAME);

        try {

          // Always try to obtain the latest code.
          const response = await fetch(
            new Request(request, {
              cache: 'no-cache'
            })
          );

          if (isSuccessful(response)) {

            await saveResponse(cache, request, response);

          }

          return response;

        } catch (error) {

          // Offline fallback.
          const cachedResponse = await cache.match(cacheKey);

          if (cachedResponse) return cachedResponse;

          return new Response(
            'Chess code is unavailable offline.',
            {
              status: 504,
              statusText: 'Offline',
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );

        }

      })()

    );

    return;

  }

  // ==========================================
  // IMAGES AND OTHER ASSETS: CACHE FIRST
  // ==========================================

  event.respondWith(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      const cachedResponse = await cache.match(cacheKey);

      if (cachedResponse) return cachedResponse;

      try {

        const response = await fetch(request);

        if (isSuccessful(response)) {

          await saveResponse(cache, request, response);

        }

        return response;

      } catch (error) {

        return new Response(
          'This Chess resource is unavailable offline.',
          {
            status: 504,
            statusText: 'Offline',
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );

      }

    })()

  );

});
