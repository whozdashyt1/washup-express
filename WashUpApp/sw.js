const CACHE_NAME = "washup-app-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./staff.html",
  "./micrologic.html",
  "./presenter.html",
  "./config.js",
  "./css/styles.css",
  "./js/core.js",
  "./assets/washuplogo.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
