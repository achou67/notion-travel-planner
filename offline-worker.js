const cacheName = "notion-travel-planner-shell-v1";
const assets = ["/", "/planner.js", "/schedule.css", "/planner.css", "/tripView.js",
  "/tripCovers.js", "/tripCoordinates.js", "/checklist.js", "/demo.js", "/offline.js"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = request.mode === "navigate" && url.pathname.startsWith("/trips/") ? "/" : url.pathname;
  if (assets.includes(path)) {
    event.respondWith(fetch(request).catch(async () => (await (await caches.open(cacheName)).match(path)) || Response.error()));
  }
});
