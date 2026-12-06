// Meal Pond: network-first so updates show right away; the cache is the offline fallback.
// Only touches caches named "meal-pond-*", so other apps on the same site keep theirs.
const CACHE_PREFIX = "meal-pond-";
const CACHE_NAME = CACHE_PREFIX + "v6";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./meals.css",
  "./meals.js",
  "./cloud-config.js",
  "./cloud.js",
  "./manifest.json",
  "./styles.css",
  "./turtleicon.png",
  "./vendor/chart.umd.min.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES_TO_CACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
