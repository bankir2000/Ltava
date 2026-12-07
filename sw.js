// Service Worker — статика в кеші, сторінки завжди свіжі (network-first)
const CACHE = 'ltava-static-v3';   // ← збільшуйте номер при кожній зміні списку файлів
const BASE = '/Ltava/';

// Усе лежить у цьому ж репозиторії (GitHub Pages), без зовнішніх CDN
const STATIC = [
  BASE,
  BASE + 'index.html',
  BASE + 'help.html',
  BASE + 'lib/vue.min.js',
  BASE + 'lib/vue-the-mask.js',
  BASE + 'lib/tailwind.min.css',
  BASE + 'icon-192.png',
  BASE + 'icon-512.png',
  BASE + 'icon-maskable-192.png',
  BASE + 'icon-maskable-512.png',
  BASE + 'apple-touch-icon.png',
  BASE + 'favicon.ico',
  BASE + 'manifest.json',
];

// Ці файли беремо з мережі першими, кеш — тільки якщо немає зв'язку
const NETWORK_FIRST = [BASE, BASE + 'index.html', BASE + 'help.html', BASE + 'sw.js'];

// Встановлення: кешуємо кожен файл окремо — одна помилка не ламає решту
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(
        STATIC.map(url => c.add(url).catch(err => console.warn('SW: не закешовано', url, err)))
      ))
      .then(() => self.skipWaiting())
  );
});

// Активація: видаляємо старі кеші
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;   // зовнішні запити не чіпаємо

  if (NETWORK_FIRST.includes(url.pathname)) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
  } else {
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(cached => {
        if (cached) return cached;
        return fetch(e.request).then(res => {
          if (!res || res.status !== 200 || res.type === 'opaque') return res;
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        });
      })
    );
  }
});
