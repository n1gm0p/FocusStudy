/* Focus Space app-shell service worker.
 *
 * Caches:
 *  - hashed static assets (/_next/static, icons)
 *  - document shells for /focus, /focus/session, /focus/summary (visited once online)
 *
 * Never caches:
 *  - POST / server actions
 *  - /api/auth/*
 *  - RSC flight payloads
 *  - /dashboard personalized HTML
 */

const VERSION = "v2";
const STATIC_CACHE = `focus-static-${VERSION}`;
const SHELL_CACHE = `focus-shell-${VERSION}`;

const SHELL_PATHS = new Set([
  "/focus",
  "/focus/session",
  "/focus/summary",
]);

const PRECACHE_URLS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await cache.addAll(PRECACHE_URLS);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, SHELL_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !keep.has(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") {
    return;
  }

  if (data.type === "SKIP_WAITING") {
    void self.skipWaiting();
    return;
  }

  if (data.type === "WARM_SHELL") {
    event.waitUntil(warmShellCache());
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.startsWith("/api/auth")) {
    return;
  }

  if (request.headers.has("Next-Action")) {
    return;
  }

  // Never store RSC/flight payloads — they can embed private user state.
  if (isRscRequest(request, url)) {
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (request.mode === "navigate" && isShellPath(url.pathname)) {
    event.respondWith(networkFirstShell(request));
    return;
  }

  // Everything else (dashboard, marketing, APIs): network only.
});

function isRscRequest(request, url) {
  return (
    url.searchParams.has("_rsc") ||
    request.headers.get("RSC") === "1" ||
    request.headers.get("Next-Router-Prefetch") === "1" ||
    request.headers.get("Next-Router-State-Tree") !== null
  );
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/sw.js"
  );
}

function isShellPath(pathname) {
  if (SHELL_PATHS.has(pathname)) {
    return true;
  }

  // Trailing-slash variants.
  if (pathname.endsWith("/") && SHELL_PATHS.has(pathname.slice(0, -1))) {
    return true;
  }

  return false;
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  if (cached) {
    return cached;
  }

  const response = await fetch(request);

  if (response.ok) {
    void cache.put(request, response.clone());
  }

  return response;
}

async function networkFirstShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  const url = new URL(request.url);
  const cacheKey = shellCacheKey(url.pathname);

  try {
    const response = await fetch(request);

    // Only store real focus shells — never a sign-in redirect body as /focus.
    if (response.ok && isShellPath(new URL(response.url).pathname)) {
      void cache.put(cacheKey, response.clone());
    }

    return response;
  } catch {
    const cached = await cache.match(cacheKey);

    if (cached) {
      return cached;
    }

    return new Response("Focus Space is offline. Reconnect to continue.", {
      status: 503,
      statusText: "Service Unavailable",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

function shellCacheKey(pathname) {
  const normalized = pathname.endsWith("/") && pathname.length > 1
    ? pathname.slice(0, -1)
    : pathname;

  return new Request(new URL(normalized, self.location.origin).href, {
    credentials: "same-origin",
  });
}

async function warmShellCache() {
  const cache = await caches.open(SHELL_CACHE);

  for (const path of SHELL_PATHS) {
    try {
      const response = await fetch(path, {
        credentials: "same-origin",
        redirect: "follow",
      });

      if (response.ok && isShellPath(new URL(response.url).pathname)) {
        await cache.put(shellCacheKey(path), response.clone());
      }
    } catch {
      // Warm-up is best-effort; first real visit still fills the cache.
    }
  }
}
