const CACHE_VERSION = 'development-v7';
const BUILD_ASSETS = [];
const scope = self.registration.scope;
const CACHE_PREFIX = `likelihood-ratio-rechner-${new URL(scope).pathname}-`;
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
const assets = new Set(BUILD_ASSETS.map(file => new URL(file, scope).href));

// Vite supplies the same file set used for the revision. Install it atomically.
async function precacheApp() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(Array.from(assets, url => new Request(url, { cache: 'reload' })));
}

self.addEventListener('install', event => event.waitUntil(precacheApp()));

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function respond(request, target) {
  if (assets.has(target)) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(target, { ignoreVary: true });
    if (cached) return cached;
  }
  try {
    return await fetch(request);
  } catch {
    if (request.mode !== 'navigate') return Response.error();
    return new Response('Diese Unterseite wurde noch nicht für die Offline-Nutzung geladen.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  // Query parameters configure the view, not the underlying HTML or asset.
  url.search = '';
  url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  if (assets.has(url.href) || request.mode === 'navigate') {
    event.respondWith(respond(request, url.href));
  }
});
