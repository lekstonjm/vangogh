// Service worker : l'atelier fonctionne entièrement hors ligne.
// Changer VERSION à chaque mise en ligne pour renouveler le cache.
const VERSION = 'vangogh-v14';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/config.js',
  './js/catalog.js',
  './js/brushes.js',
  './js/history.js',
  './js/storage.js',
  './js/zones.js',
  './js/zoom.js',
  './js/lights.js',
  './paintings/nuit-etoilee/data.json',
  './paintings/nuit-etoilee/painting.jpg',
  './paintings/nuit-etoilee/sketch.jpg',
  './paintings/nuit-etoilee/zones.png',
  './paintings/grande-jatte/painting.jpg',
  './paintings/grande-jatte/sketch.jpg',
  './paintings/grande-jatte/zones.png',
  './paintings/grande-jatte/data.json',
  './paintings/nouveau-ne/painting.jpg',
  './paintings/nouveau-ne/sketch.jpg',
  './paintings/nouveau-ne/zones.png',
  './paintings/nouveau-ne/data.json',
  './paintings/aurore-cephale/painting.jpg',
  './paintings/aurore-cephale/sketch.jpg',
  './paintings/aurore-cephale/zones.png',
  './paintings/aurore-cephale/data.json',
  './paintings/tristesse-roi/painting.jpg',
  './paintings/tristesse-roi/sketch.jpg',
  './paintings/tristesse-roi/zones.png',
  './paintings/tristesse-roi/data.json',
  './paintings/chat-blanc/painting.jpg',
  './paintings/chat-blanc/sketch.jpg',
  './paintings/chat-blanc/zones.png',
  './paintings/chat-blanc/data.json',
  './paintings/chat-blanc/chat-sauvage.svg',
  './paintings/joyeux-farceurs/painting.jpg',
  './paintings/joyeux-farceurs/sketch.jpg',
  './paintings/joyeux-farceurs/zones.png',
  './paintings/joyeux-farceurs/data.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Le cache d'abord, le réseau ensuite ; les pages retombent sur index.html.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => (request.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    }),
  );
});
