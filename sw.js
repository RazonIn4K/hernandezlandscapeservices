const CACHE_NAME = 'hernandez-landscape-v61';
// Round 4 (research 03 R18): install caches only the core shell: the two home
// pages, the one stylesheet, the scripts they run, and the fonts. Everything else
// (service and town pages, gallery, videos, images) is cached at runtime on first
// visit by the fetch handler below. Payment returns always use the network.
const URLS_TO_CACHE = [
  '/',
  '/es/',
  '/assets/css/site.css?v=20261212r',
  '/assets/css/fonts-late.css?v=20260924l',
  '/assets/js/i18n.js?v=20261222a',
  '/assets/js/main.js?v=20261222a',
  '/assets/js/rings.js?v=20261212m',
  '/assets/js/static-gallery.js?v=20261212q',
  '/assets/js/motion.js?v=20261212p',
  '/assets/js/analytics.js?v=20261222a',
  '/assets/js/featured-projects.js?v=20261212p',
  '/assets/js/photo-navigation.js?v=20261212p',
  '/assets/js/project-video.js?v=20261212s',
  '/assets/js/mobile-call-cta.js?v=20261212m',
  '/assets/js/price-range-placeholder.js',
  '/assets/js/service-nav.js?v=20261212m',
  '/assets/fonts/big-shoulders-display-v24-latin-var.woff2',
  '/assets/fonts/public-sans-v21-latin-var.woff2',
  '/assets/fonts/big-shoulders-stencil-display-v30-latin-700.woff2',
  '/assets/fonts/public-sans-v21-latin-italic.woff2',
  '/assets/fonts/fraunces-v40-latin.woff2',
  '/manifest.json',
  '/assets/media/oak-bough.svg',
  '/hernandez_images/w/hernandez-logo.webp'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(URLS_TO_CACHE);
      await self.skipWaiting();
    } catch (error) {
      console.error('[service-worker] Failed to pre-cache', error);
    }
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    return;
  }

  const requestURL = new URL(event.request.url);

  if (requestURL.origin !== self.location.origin) {
    return;
  }

  // A checkout return can carry a session ID. Never store it or replay a prior visit.
  if (requestURL.pathname.startsWith('/pay/')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  const isRangeRequest = event.request.headers.has('range');
  const isMediaRequest = /\.(mp4|webm|mov|m4v|mp3|wav|ogg)$/i.test(requestURL.pathname);

  if (isRangeRequest || isMediaRequest) {
    event.respondWith(fetch(event.request));
    return;
  }

  // The owner-editable storm switch must fail closed when the network is unavailable.
  if (requestURL.pathname === '/assets/data/site-status.json') {
    event.respondWith(fetch(event.request));
    return;
  }

  if (event.request.mode === 'navigate' || requestURL.pathname === '/' || requestURL.pathname.endsWith('.html')) {
    event.respondWith(networkFirst(event.request));
  } else {
    event.respondWith(cacheFirst(event.request));
  }
});

// Keep removed pages out of offline navigation, including older query variants.
async function networkFirst(request) {
  let networkResponse;
  try {
    networkResponse = await fetch(request);
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    throw error;
  }
  try {
    if (networkResponse.status === 404 || networkResponse.status === 410) {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(request, { ignoreSearch: true });
    } else {
      await cacheResponseIfSafe(request, networkResponse);
    }
  } catch {
    // Storage restrictions must never replace a live response with an old copy.
  }
  return networkResponse;
}

async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }
  const networkResponse = await fetch(request);
  await cacheResponseIfSafe(request, networkResponse);
  return networkResponse;
}

async function cacheResponseIfSafe(request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') {
    return;
  }
  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response.clone());
}

self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});
