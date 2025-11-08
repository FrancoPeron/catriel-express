import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './hooks/useAuth';

// PWA Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Register the service worker at site root and explicitly set scope to
    // '/' so it controls all routes under the root. Helps when the site is
    // hosted behind proxies/CDNs like Cloudflare Pages.
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(registration => {
      console.log('SW registered: ', registration);

      // Log lifecycle states to help diagnose production problems
      if (registration.installing) console.log('SW state: installing');
      if (registration.waiting) console.log('SW state: waiting');
      if (registration.active) console.log('SW state: active');

    }).catch(registrationError => {
      console.log('SW registration failed: ', registrationError);
    });

    // Listen for controller changes (when a new SW takes control)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      console.log('Service worker controller changed.');
    });
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);