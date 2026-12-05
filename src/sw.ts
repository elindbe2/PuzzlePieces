/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { SHARE_CACHE, SHARE_TARGET_PATH, SHARED_IMAGE_KEY, SHARED_QUERY_PARAM } from './core/share';

declare const self: ServiceWorkerGlobalScope;

// Web Share Target: Android "Share image" -> POST multipart to /share-target.
// Stash the file in Cache Storage and redirect to the app, which picks it up.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || !url.pathname.endsWith(`/${SHARE_TARGET_PATH}`)) return;
  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData();
        const file = form.getAll('image').find((f): f is File => f instanceof File);
        if (file) {
          const cache = await caches.open(SHARE_CACHE);
          await cache.put(
            SHARED_IMAGE_KEY,
            new Response(file, { headers: { 'Content-Type': file.type || 'image/*' } }),
          );
        }
      } catch {
        // Fall through to the app; it will just show the start screen.
      }
      return Response.redirect(new URL(`./?${SHARED_QUERY_PARAM}=1`, self.registration.scope), 303);
    })(),
  );
});

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));
