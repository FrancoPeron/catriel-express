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
  '/Comprobante.pdf'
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
        // Si tampoco hay index.html, devolver offline.html cacheado
        const offline = await cache.match('/offline.html');
        if (offline) return offline;
        // Como último recurso, devolver HTML embebido
        return new Response(`<!doctype html><html><body><h1>Sin conexión</h1><p>Revisa tu conexión e intenta de nuevo.</p></body></html>`, {
          headers: { 'Content-Type': 'text/html' }
        });
      }
    })());
    return;
  }

  // For assets: stale-while-revalidate, con fallback universal
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cachedResponse = await cache.match(event.request);
    const networkFetch = fetch(event.request).then(async networkResponse => {
      try {
        if (networkResponse && networkResponse.status === 200) {
          await cache.put(event.request, networkResponse.clone());
        }
      } catch (e) {}
      return networkResponse;
    }).catch(() => {});

    // Si hay cache, úsalo
    if (cachedResponse) return cachedResponse;
    // Si hay red, úsala
    if (networkFetch) return networkFetch;

    // Fallbacks según tipo de asset
    const accept = event.request.headers.get('accept') || '';
    const url = event.request.url;
    if (url.endsWith('.js') || accept.includes('application/javascript')) {
      return new Response('// offline', { headers: { 'Content-Type': 'application/javascript' } });
    }
    if (url.endsWith('.css') || accept.includes('text/css')) {
      return new Response('/* offline */', { headers: { 'Content-Type': 'text/css' } });
    }
    if (url.match(/\.(png|jpg|jpeg|gif|webp|svg)$/) || accept.includes('image/')) {
      // SVG de error
      return new Response(`<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128'><rect width='100%' height='100%' fill='#f3f4f6'/><text x='50%' y='50%' font-size='16' text-anchor='middle' fill='#888' dy='.3em'>Sin conexión</text></svg>`, { headers: { 'Content-Type': 'image/svg+xml' } });
    }
    if (url.match(/\.(woff2?|ttf|otf|eot)$/) || accept.includes('font/')) {
      return new Response('', { headers: { 'Content-Type': 'font/woff2' } });
    }
    // Otros: devolver offline.html si existe
    const offline = await cache.match('/offline.html');
    if (offline) return offline;
    // Último recurso: HTML embebido
    return new Response(`<!doctype html><html><body><h1>Sin conexión</h1><p>Recurso no disponible offline.</p></body></html>`, { headers: { 'Content-Type': 'text/html' } });
  })());
});
