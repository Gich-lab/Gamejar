
/*
 * CHESS SERVICE WORKER
 *
 * File: chess-sw.js
 *
 * Features:
 * - Independent from Sudoku's service worker.
 * - Pre-caches essential Chess resources.
 * - Supports offline access to previously visited pages.
 * - Dynamically caches same-origin resources, including wallpapers.
 * - Checks for new versions.
 * - Waits for the user to click New game before activating an update.
 * - Does not interfere with Chess rules, Three.js or themes.
 */

// ============================================
// CONFIGURATION
// ============================================

// Change this version whenever you publish a new release.
const VERSION = 'chess-3d-v1.3';

// Chess-specific cache name.
const CACHE_NAME = `chess-3d-${VERSION}`;

// Resources required for the Chess application.
// Paths are relative to the Chess HTML directory.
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

// Remove query strings and fragments so that, for example:
//
// chess-polish.js?v=3
//
// and
//
// chess-polish.js?v=4
//
// use the same cache key.

function keyFor(url) {
  const normalized = new URL(url);

  normalized.search = '';
  normalized.hash = '';

  return normalized.href;
}

// ============================================
// INSTALL
// ============================================

self.addEventListener('install', event => {

  event.waitUntil(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      // Download the essential files.
      // Installation fails if a required resource is unavailable.
      for (const asset of CORE_ASSETS) {

        const request = new Request(asset, {
          cache: 'reload'
        });

        const response = await fetch(request);

        if (!response.ok) {
          throw new Error(
            `Failed to cache Chess resource: ${asset}`
          );
        }

        await cache.put(
          keyFor(request.url),
          response
        );

      }

      // Deliberately do not call skipWaiting() here.
      // The user activates updates through the New game button.

    })()

  );

});

// ============================================
// MESSAGE HANDLING
// ============================================

// The Chess page sends this message when the user
// clicks New game while an update is waiting.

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

      // Delete only old Chess caches.
      // Sudoku caches remain untouched.
      await Promise.all(

        cacheNames
          .filter(name =>
            name.startsWith('chess-3d-') &&
            name !== CACHE_NAME
          )
          .map(name => caches.delete(name))

      );

      // Take control of eligible open Chess pages.
      await self.clients.claim();

    })()

  );

});

// ============================================
// FETCH
// ============================================

self.addEventListener('fetch', event => {

  const request = event.request;

  // Only handle GET requests.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Ignore external resources.
  if (url.origin !== self.location.origin) return;

  // Use normalized cache keys.
  const cacheKey = keyFor(request.url);

  // ==========================================
  // HTML NAVIGATION: NETWORK FIRST
  // ==========================================

  if (request.mode === 'navigate') {

    event.respondWith(

      (async () => {

        const cache = await caches.open(CACHE_NAME);

        try {

          // Fetch the latest HTML first.
          const response = await fetch(request);

          if (response.ok) {

            // Store the visited HTML page for offline use.
            await cache.put(
              cacheKey,
              response.clone()
            );

          }

          return response;

        } catch (error) {

          // If offline, try the exact requested page.
          const cachedPage = await cache.match(cacheKey);

          if (cachedPage) {
            return cachedPage;
          }

          // If the exact page is unavailable, use any
          // previously cached Chess navigation page.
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
  // STATIC RESOURCES: CACHE FIRST
  // ==========================================

  event.respondWith(

    (async () => {

      const cache = await caches.open(CACHE_NAME);

      // Return a cached resource immediately if available.
      const cachedResponse = await cache.match(cacheKey);

      if (cachedResponse) {
        return cachedResponse;
      }

      // Otherwise, retrieve it from the network.
      try {

        const response = await fetch(request);

        if (response.ok) {

          // Cache successful same-origin GET resources.
          await cache.put(
            cacheKey,
            response.clone()
          );

        }

        return response;

      } catch (error) {

        // Return a clear offline response if no cached
        // version of the requested resource exists.
        return new Response(
          'This Chess resource is unavailable offline.',
          {
            status: 504,
            statusText: 'Gateway Timeout',
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );

      }

    })()

  );

});
