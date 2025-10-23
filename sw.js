const CACHE_NAME = 'catriel-express-cache-v5';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.svg',
  '/logo-login.svg',
  '/logo-icon-pwa.svg',
  '/Comprobante.pdf',
  // CDN Assets - Caching these makes the app shell load offline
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

// Install event: open cache and add app shell files
self.addEventListener('install', event => {
  self.skipWaiting(); // Force the new service worker to activate immediately
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache, adding app shell files.');
        // addAll is atomic - if one file fails, the whole operation fails.
        return cache.addAll(urlsToCache);
      }).catch(error => {
        console.error('Failed to cache app shell during install:', error);
      })
  );
});

// Activate event: clean up old caches
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim()) // Take control of all open clients
  );
});

// Fetch event: Stale-While-Revalidate strategy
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

    event.respondWith(
        caches.open(CACHE_NAME).then(cache => {
            return cache.match(event.request).then(cachedResponse => {
                // Go to the network in the background to update the cache.
                const fetchPromise = fetch(event.request).then(networkResponse => {
                    // Check if we received a valid response and cache it for next time.
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put(event.request, networkResponse.clone());
                    }
                    return networkResponse;
                }).catch(error => {
                    // The network request failed, which is fine if we're offline.
                    // We've already responded from cache if it was available.
                    console.warn(`Fetch failed for: ${event.request.url}`, error);
                });

                // Return the cached response immediately if it exists, 
                // otherwise, wait for the network response.
                // This is key for offline startup: the cached response for index.html is returned instantly.
                return cachedResponse || fetchPromise;
            });
        })
    );
});
