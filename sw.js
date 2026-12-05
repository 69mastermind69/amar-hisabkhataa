
"use strict";

/* ==========================================
   AMAR HISABKHATA - SERVICE WORKER
   Offline Support + Cache Management
========================================== */

const CACHE_NAME = "amar-hisab-v6";

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./db.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/icon.svg"
];

/* ==========================================
   INSTALL
========================================== */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(APP_SHELL);

      await self.skipWaiting();
    })()
  );
});

/* ==========================================
   ACTIVATE
========================================== */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith("amar-hisab-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* ==========================================
   FETCH
========================================== */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Only handle same-origin requests.
  if (url.origin !== self.location.origin) return;

  /* ========================================
     HTML NAVIGATION
     Network first, cache fallback
  ======================================== */

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(request);

          if (response.ok) {
            const indexURL = new URL(
              "./index.html",
              self.registration.scope
            ).href;

            await cache.put(
              indexURL,
              response.clone()
            );
          }

          return response;

        } catch (error) {
          const indexURL = new URL(
            "./index.html",
            self.registration.scope
          ).href;

          const rootURL = self.registration.scope;

          const cached =
            await cache.match(indexURL) ||
            await cache.match(rootURL);

          if (cached) {
            return cached;
          }

          return new Response(
            "অফলাইন অবস্থায় অ্যাপের পেজ পাওয়া যায়নি।",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }

  /* ========================================
     APP FILES
     Network first, cache fallback
  ======================================== */

  const isAppFile = APP_SHELL.some(path => {
    const fileURL = new URL(
      path,
      self.registration.scope
    );

    return url.href === fileURL.href;
  });

  if (isAppFile) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(request);

          if (response.ok) {
            await cache.put(
              request,
              response.clone()
            );
          }

          return response;

        } catch (error) {
          const cached = await cache.match(request);

          if (cached) {
            return cached;
          }

          return new Response(
            "অফলাইন: ফাইল পাওয়া যায়নি।",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );
  }
});
