/* sw.js — keeps the reader working with no network at all.
   The shell is precached; Quran files are cached the first time they are read. */
var CACHE = 'mushaf-muyassar-v3';
var SHELL = [
  './',
  './index.html',
  './css/app.css',
  './js/text.js',
  './js/tajweed.js',
  './js/i18n.js',
  './js/store.js',
  './js/data.js',
  './js/render.js',
  './js/app.js',
  './data/meta.js',
  './data/search.js',
  './fonts/kfgqpc-uthmanic-hafs.woff2',
  './fonts/amiri-quran-0.woff2',
  './fonts/noto-naskh-400-0.woff2',
  './manifest.webmanifest',
  './icons/icon-192.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(url).catch(function () { /* a missing optional file must not break install */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
