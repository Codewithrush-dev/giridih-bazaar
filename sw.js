// sw.js — Giridih Bazaar service worker (app shell caching + offline)
const CACHE = 'giridih-bazaar-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/customer.html',
  '/seller.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-180.png',
  '/icon-32.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first for API, cache-first for static assets
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/api/')) {
    // always go to network for API
    e.respondWith(fetch(e.request).catch(() => new Response(JSON.stringify({error:'Offline — network nahi mil raha'}), {headers:{'Content-Type':'application/json'}})));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => {
      const fetchPromise = fetch(e.request).then(networkRes => {
        // update cache for same-origin GET
        if (networkRes && networkRes.ok && e.request.method === 'GET') {
          const clone = networkRes.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return networkRes;
      }).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
