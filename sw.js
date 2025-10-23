const CACHE_NAME = 'catriel-express-cache-v6';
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

    // Strategy for navigation requests (opening the app): Network falling back to Cache
    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request).catch(() => {
                // If the network fails, serve the main app page from the cache.
                return caches.match('/index.html');
            })
        );
        return;
    }

    // Strategy for all other requests (assets, etc.): Stale-While-Revalidate
    event.respondWith(
        caches.open(CACHE_NAME).then(cache => {
            return cache.match(event.request).then(cachedResponse => {
                const fetchPromise = fetch(event.request).then(networkResponse => {
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put(event.request, networkResponse.clone());
                    }
                    return networkResponse;
                }).catch(error => {
                    console.warn(`Fetch failed for: ${event.request.url}`, error);
                });

                return cachedResponse || fetchPromise;
            });
        })
    );
});
