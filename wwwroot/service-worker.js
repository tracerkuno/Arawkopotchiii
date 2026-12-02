// Offline shell for Arawkopotchi.
// Strategy: code (HTML/JS/CSS/manifest) is network-first so a new deploy is picked up immediately and the
// cache is only the offline fallback. Images and icons are cache-first. API calls are never cached.
// (The old worker was cache-first for everything, so players kept running old code until the cache name changed.)
const CACHE_NAME = "arawkopotchi-shell-v5";
const APP_SHELL = [
  "/", "/index.html", "/manifest.webmanifest", "/css/style.css",
  "/js/main.js", "/js/pet.js", "/js/audio.js", "/js/food.js", "/js/rooms.js", "/js/shop.js", "/js/sprites.js", "/js/achievements.js",
  "/js/games/base.js", "/js/games/basketball.js", "/js/games/catcher.js", "/js/games/breaker.js", "/js/games/runner.js",
  "/js/games/simon.js", "/js/games/cooking.js", "/js/games/fishing.js", "/js/games/shooter.js", "/js/games/flappy.js",
  "/js/games/whack.js", "/js/games/memory.js", "/js/games/pong.js",
  "/assets/mochi-sprites.png", "/assets/pixelpet-room.png",
  "/assets/icons/arawkopotchi-192.png", "/assets/icons/arawkopotchi-512.png"
];

self.addEventListener("install", event => {
  // One missing file must not make the whole install fail, so each file is cached on its own.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.all(APP_SHELL.map(url => cache.add(url).catch(() => console.warn("Not cached:", url)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const isCode = url => /\.(?:js|css|html|webmanifest)$/.test(url.pathname) || url.pathname === "/";

self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) {          // 503 (not an empty 200) so the game knows it is offline
    event.respondWith(fetch(request).catch(() => new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "Content-Type": "application/json" } })));
    return;
  }

  if (request.mode === "navigate" || isCode(url)) {
    event.respondWith(
      fetch(request)
        .then(response => { if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(c => c.put(request, copy)); } return response; })
        .catch(() => caches.match(request).then(hit => hit || (request.mode === "navigate" ? caches.match("/index.html") : Response.error())))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(c => c.put(request, copy)); }
      return response;
    }))
  );
});
