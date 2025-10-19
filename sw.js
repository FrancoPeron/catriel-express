const CACHE_NAME = 'catriel-express-cache-v4';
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
        console.log('Opened cache');
        // Use a more robust addAll that doesn't fail if one request fails
        const promises = urlsToCache.map(url => {
            return fetch(new Request(url, { mode: 'cors' })).then(response => {
                if (response.ok) {
                    return cache.put(url, response);
                }
                console.warn('Failed to fetch and cache', url);
                return Promise.resolve();
            }).catch(err => {
                console.warn('Failed to fetch and cache with error:', url, err);
            });
        });
        return Promise.all(promises);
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

// Fetch event: Stale-while-revalidate with offline fallback
self.addEventListener('fetch', event => {
    // Ignore non-GET requests and requests to Firebase/Google APIs.
    if (
        event.request.method !== 'GET' ||
        event.request.url.includes('firestore.googleapis.com') ||
        event.request.url.includes('google.com/recaptcha') ||
        event.request.url.includes('googleapis.com/identitytoolkit')
    ) {
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            // 1. Try to get the response from the cache first.
            const cachedResponse = await cache.match(event.request);
            
            // 2. In parallel, try to fetch from the network.
            const networkResponsePromise = fetch(event.request)
                .then(networkResponse => {
                    // If the fetch is successful, update the cache.
                    if (networkResponse && networkResponse.ok) {
                        cache.put(event.request, networkResponse.clone());
                    }
                    return networkResponse;
                })
                .catch(() => {
                    // If the network fails and it's a navigation request,
                    // serve the main app page from the cache as a fallback.
                    if (event.request.mode === 'navigate') {
                        return cache.match('/index.html');
                    }
                    // For other failed requests, there's no specific fallback.
                    return null;
                });

            // 3. Return the cached response if it exists, otherwise wait for the network response.
            // This ensures the app loads instantly from cache while updating in the background,
            // and provides a reliable offline fallback.
            return cachedResponse || networkResponsePromise;
        })
    );
});