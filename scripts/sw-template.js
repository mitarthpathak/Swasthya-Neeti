/* Service worker. The build fills in VERSION and FILES (see vite.config.ts). */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `sn-${VERSION}`;
// Hosts may send "Vary: Origin", which would otherwise make saved scripts look like the wrong ones.
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  // "reload" skips the browser cache, so an old page is never stored under a new version.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith('sn-') && name !== CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Health data is private: nothing under /api is ever stored on the phone.
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    // New version when online, saved page when not or when the network hangs.
    event.respondWith(
      fetch(request, { signal: AbortSignal.timeout(4000) }).catch(
        async () => (await caches.match('/', ANY)) ?? Response.error(),
      ),
    );
    return;
  }

  event.respondWith(
    caches.match(request, ANY).then(
      (saved) =>
        saved ??
        fetch(request).then((response) => {
          // File names in /assets change with their content, so they can be kept.
          if (response.ok && url.pathname.startsWith('/assets/')) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
          }
          return response;
        }),
    ),
  );
});
