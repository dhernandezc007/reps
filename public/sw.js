// Opens offline: the page comes from the network when it can, from the cache when it can't.
const C = 'reps-1'
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(['./', './manifest.webmanifest', './icon-180.png']))) })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const save = (r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(e.request, copy))) } return r }
  // Built files have a hash in their name, so a cached copy is always right.
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(save)))
  else e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./'))))
})
