
"use strict";

/* ==========================================
   AMAR HISABKHATA - SERVICE WORKER
   Offline Support + Cache Management
========================================== */

const CACHE_NAME = "amar-hisab-v7";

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

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  /* ========================================
     HTML NAVIGATION
     Cache first, network fallback
  ======================================== */

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        const indexURL = new URL(
          "./index.html",
          self.registration.scope
        ).href;

        const rootURL = self.registration.scope;

        // Try cached HTML first
        const cached =
          await cache.match(rootURL) ||
          await cache.match(indexURL);

        if (cached) {
          // Update cache in background when online
          fetch(request)
            .then(response => {
              if (response.ok) {
                return cache.put(
                  indexURL,
                  response.clone()
                );
              }
            })
            .catch(() => {});

          return cached;
        }

        // No cached HTML: try network
        try {
          const response = await fetch(request);

          if (response.ok) {
            await cache.put(
              indexURL,
              response.clone()
            );
          }

          return response;

        } catch (error) {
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
     Cache first, network fallback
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

        const cached = await cache.match(request);

        if (cached) {
          // Refresh cached file in background
          fetch(request)
            .then(response => {
              if (response.ok) {
                return cache.put(
                  request,
                  response.clone()
                );
              }
            })
            .catch(() => {});

          return cached;
        }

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
