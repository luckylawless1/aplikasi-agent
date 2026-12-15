// Service worker Aplikasi Agent: cache app shell saja.
// API (workers.dev / /api/) TIDAK PERNAH di-cache.
const CACHE_NAME = 'aplikasi-agent-shell-2026-12-15-prompt-builder1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/util.js',
  './js/decisions.js',
  './js/chain.js',
  './js/artifacts.js',
  './js/prompt-builder.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  // Jangan sentuh API / WebSocket / request non-GET / origin lain (font, media).
  if (event.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;
  // Navigasi: network-first supaya versi baru selalu diambil, fallback cache.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Aset shell lain (modul JS, ikon): cache-first, lalu network.
  // Modul JS ikut di-precache saat install, jadi versi modul selalu
  // sepasang dengan index.html dari cache yang sama.
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
