const CACHE_VERSION = 'development-v7';
const BUILD_ASSETS = {};
const scope = self.registration.scope;
const CACHE_PREFIX = `likelihood-ratio-rechner-${new URL(scope).pathname}-`;
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
const assets = new Map(Object.entries(BUILD_ASSETS).map(([file, integrity]) =>
  [new URL(file, scope).href, integrity]));

// WebKit can lose Cache Storage entries while the worker is still active.
// Keep only the public build files in IndexedDB, keyed by release and URL.
async function withFiles(mode, run) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open(CACHE_PREFIX + "offline", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("files", mode);
      tx.onabort = () => reject(tx.error);
      const request = run(tx.objectStore("files"));
      tx.oncomplete = () => resolve(request?.result);
    });
  } finally {
    db.close();
  }
}

async function saveCache(files) {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(files.map(([url, file]) => cache.put(url, asResponse(file))));
  if ((await cache.keys()).length < assets.size) throw new Error("Offline-Cache unvollständig");
}

function asResponse(file) {
  return new Response(file.body, { headers: file.headers });
}

async function precacheApp() {
  // An old HTML file can still return 200 during a Pages rollout. Reject mixed
  // releases before writing either store, leaving the active version untouched.
  const files = await Promise.all(Array.from(assets, async ([url, integrity]) => {
    const response = await fetch(url, { cache: "reload", credentials: "omit", integrity });
    if (response.status !== 200 || response.redirected) throw new Error("Offline-Datei fehlt: " + url);
    // Fetch has already decoded the body.
    const headers = new Headers(response.headers);
    for (const key of ["content-encoding", "content-length", "transfer-encoding"]) headers.delete(key);
    return [url, { body: await response.arrayBuffer(), headers: [...headers] }];
  }));
  const saved = await Promise.allSettled([
    saveCache(files),
    withFiles("readwrite", store => {
      for (const [url, file] of files) store.put(file, [CACHE_NAME, url]);
    })
  ]);
  if (saved.every(result => result.status === "rejected")) throw saved[0].reason;
}

async function fromStorage(url) {
  const cached = await caches.match(url, { cacheName: CACHE_NAME, ignoreVary: true }).catch(() => null);
  if (cached) return cached;
  const file = await withFiles("readonly", store => store.get([CACHE_NAME, url])).catch(() => null);
  return file && asResponse(file);
}

async function activate() {
  await Promise.allSettled([
    caches.keys().then(keys => Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)))),
    withFiles("readwrite", store => {
      store.getAllKeys().onsuccess = event => {
        for (const key of event.target.result) {
          if (key[0] !== CACHE_NAME) store.delete(key);
        }
      };
    })
  ]);
  await self.clients.claim();
}

self.addEventListener("install", event => event.waitUntil(precacheApp()));
self.addEventListener("activate", event => event.waitUntil(activate()));
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

async function respond(request, target) {
  if (assets.has(target)) {
    const cached = await fromStorage(target);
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
