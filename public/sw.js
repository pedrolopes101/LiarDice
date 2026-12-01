// LiarDice service worker: makes the web app work offline after the first visit.
// - Pages and other unversioned files: network first, cached copy when offline,
//   so a new deploy shows up on the next visit.
// - Bundled files (/_expo/, /assets/) have a content hash in their URL and never
//   change, so they are served from the cache first.
const CACHE = 'liardice-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./', 'manifest.webmanifest', 'icons/icon-192.png'])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.headers.has('range')) {
    // Audio is fetched in byte ranges. Partial (206) responses can't be cached,
    // so serve the full cached file when there is one, and cache it otherwise.
    event.respondWith(caches.match(url.href).then((cached) => cached || fetch(request)));
    event.waitUntil(caches.match(url.href).then((cached) => cached || store(url.href, fetch(url.href))));
    return;
  }

  const hashed = url.pathname.includes('/_expo/') || url.pathname.includes('/assets/');
  event.respondWith(hashed ? cacheFirst(request) : networkFirst(request));
});

/** Caches a complete (200) response. Never throws: caching is best effort. */
async function store(request, responsePromise) {
  try {
    const response = await responsePromise;
    if (response.status === 200) await (await caches.open(CACHE)).put(request, response);
  } catch {
    // Offline or not cacheable: nothing to store.
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  store(request, Promise.resolve(response.clone()));
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    store(request, Promise.resolve(response.clone()));
    return response;
  } catch (error) {
    const cached = (await caches.match(request)) || (request.mode === 'navigate' && (await caches.match('./')));
    if (cached) return cached;
    throw error;
  }
}
