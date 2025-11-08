const CACHE_NAME = 'catriel-express-cache-v6';

// Separate local essential assets (app-shell) from optional/external assets.
const LOCAL_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/logo.svg',
  '/logo-login.svg',
  '/logo-icon-pwa.svg',
  '/Comprobante.pdf',
  '/assets/index-C9A3ESTM.js',
  '/assets/manifest-B9QdlbAL.json'
];

const EXTERNAL_ASSETS = [
  // CDN Assets - try to cache but don't fail installation if they fail
  'https://cdn.tailwindcss.com',
  // Firebase ES Modules (from importmap)
  'https://aistudiocdn.com/firebase@^12.3.0/compat/app',
  'https://aistudiocdn.com/firebase@^12.3.0/compat/auth',
  'https://aistudiocdn.com/firebase@^12.3.0/compat/firestore',
  // Other libraries
  'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  'https://cdn.jsdelivr.net/npm/signature_pad@4.0.0/dist/signature_pad.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js',
  // React ES Modules
  'https://aistudiocdn.com/react@^19.2.0',
  'https://aistudiocdn.com/react-dom@^19.2.0/client'
];

// Install event: cache local app-shell first (must succeed), then attempt
// to cache external assets without failing the install if they fail.
self.addEventListener('install', event => {
  self.skipWaiting(); // Force the new service worker to activate immediately

  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Cache local assets (important for navigation fallback). If this fails
      // we want the install to fail, so the worker won't activate without
      // the app-shell cached.
      console.log('Caching local app-shell assets...');
      await cache.addAll(LOCAL_ASSETS);
      console.log('Local assets cached.');
    } catch (err) {
      console.error('Failed to cache local app shell during install:', err);
      throw err; // fail the install so we don't activate a partial worker
    }

    // Cache external assets best-effort: use Promise.allSettled so failures
    // don't block activation.
    try {
      await Promise.allSettled(EXTERNAL_ASSETS.map(async url => {
        try {
          const resp = await fetch(url, { mode: 'no-cors' });
          // For no-cors responses, we can't call resp.ok reliably, but we can
          // still put the response in cache if it doesn't throw.
          await cache.put(url, resp.clone());
          console.log('Cached external asset:', url);
        } catch (e) {
          console.warn('Could not cache external asset (best-effort):', url, e);
        }
      }));
    } catch (e) {
      // Shouldn't get here, but log defensively.
      console.warn('Error while caching external assets (ignored):', e);
    }
  })());
});

// Activate event: clean up old caches
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map(name => {
      if (cacheWhitelist.indexOf(name) === -1) {
        console.log('Deleting old cache:', name);
        return caches.delete(name);
      }
      return Promise.resolve();
    }));
    await self.clients.claim(); // Take control of all open clients
  })());
});

// Fetch event: Different strategies for navigation vs. other requests
self.addEventListener('fetch', event => {
  // Ignore non-GET requests and requests to Firebase/Google APIs.
  if (
    event.request.method !== 'GET' ||
    event.request.url.includes('firestore.googleapis.com') ||
    event.request.url.includes('google.com/recaptcha') ||
    event.request.url.includes('googleapis.com/identitytoolkit')
  ) {
    // Let the browser handle these requests as usual.
    return;
  }

  // Navigation requests (entering the app) - network-first, fallback to cache.
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // Try network first (so users get latest index and JS)
        const networkResponse = await fetch(event.request);
        return networkResponse;
      } catch (err) {
        // If network fails, try cached index.html (app shell)
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match('/index.html');
        if (cached) return cached;
        // As a last resort return a simple offline response to avoid gray browser page
        return new Response(`<!doctype html><html><body><h1>Sin conexión</h1><p>Revisa tu conexión e intenta de nuevo.</p></body></html>`, {
          headers: { 'Content-Type': 'text/html' }
        });
      }
    })());
    return;
  }

  // For assets: stale-while-revalidate
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cachedResponse = await cache.match(event.request);
    const networkFetch = fetch(event.request).then(async networkResponse => {
      try {
        if (networkResponse && networkResponse.status === 200) {
          await cache.put(event.request, networkResponse.clone());
        }
      } catch (e) {
        // Ignore put errors
      }
      return networkResponse;
    }).catch(() => {
      // network failed
    });

    // Prefer cache, otherwise wait for network. If both fail, undefined will be returned
    return cachedResponse || networkFetch;
  })());
});
