const CACHE_NAME = 'catriel-express-cache-v3';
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
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch event: serve from cache first, then network
self.addEventListener('fetch', event => {
    // We only want to cache GET requests.
    if (event.request.method !== 'GET') {
        return;
    }

    // For Firebase and Google APIs, always go to the network.
    if (event.request.url.includes('firestore.googleapis.com') || event.request.url.includes('google.com/recaptcha') || event.request.url.includes('googleapis.com/identitytoolkit')) {
        return;
    }
    
    event.respondWith(
        caches.match(event.request)
        .then(response => {
            // Cache hit - return response
            if (response) {
              return response;
            }

            // Not in cache, clone the request, fetch from network, and cache the response
            const fetchRequest = event.request.clone();

            return fetch(fetchRequest).then(
              response => {
                // Check if we received a valid response to cache
                if(!response || response.status !== 200 || (response.type !== 'basic' && response.type !== 'cors')) {
                   return response;
                }

                const responseToCache = response.clone();

                caches.open(CACHE_NAME)
                  .then(cache => {
                    cache.put(event.request, responseToCache);
                  });

                return response;
              }
            );
        })
    );
});