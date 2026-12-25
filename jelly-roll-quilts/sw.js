// Keeps a copy of the site on the device, so it opens without internet. tools/pages.js fills in the version and the files.
const CACHE = 'quiltflow-' + 'VERSION', FILES = [/* FILES */], FONTS = 'quiltflow-fonts';

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('quiltflow-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(async c => await c.match(request) || fetch(request).then(r => { if (r.ok) c.put(request, r.clone()); return r; })));
  } else if (url.origin === location.origin && url.href.startsWith(self.registration.scope) && !url.search) {   // the network first, the copy when there is none
    e.respondWith(fetch(request).catch(async () => await (await caches.open(CACHE)).match(request, { ignoreVary: true }) || Response.error()));
  }
});
