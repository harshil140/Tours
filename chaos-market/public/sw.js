// Offline support: cache on first use, serve from cache, refresh the page shell when online.
const C = 'chaos-market-1'
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', './manifest.webmanifest', './icon.svg'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('chaos-market-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const net = () => fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)) } return r })
  if (e.request.mode === 'navigate') e.respondWith(net().catch(() => caches.match('./')))
  else e.respondWith(caches.match(e.request).then(r => r || net()))
})
