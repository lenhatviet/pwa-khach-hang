const CACHE_NAME = "sit-dem-v2";
const APP_SHELL = ["/", "/manifest.webmanifest", "/images/icon-192.png", "/images/icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key.startsWith("sit-dem-") && key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === "/api/menu") {
    const cachePromise = caches.open(CACHE_NAME);
    const refresh = cachePromise.then(async cache => {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    });
    event.waitUntil(refresh.then(() => undefined, () => undefined));
    event.respondWith((async () => {
      const cache = await cachePromise;
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        return await refresh;
      } catch {
        return new Response(JSON.stringify({ error: "Menu chưa được lưu trên thiết bị và hiện không có kết nối mạng." }), {
          status: 503,
          headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
        });
      }
    })());
    return;
  }
  if (url.pathname.startsWith("/api/")) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const appShell = await cache.match("/");
        if (appShell) return appShell;
      }
      throw error;
    }
  })());
});
