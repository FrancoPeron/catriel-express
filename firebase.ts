
// FIX: Import firebase compat modules to make the firebase global object available and typed.
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

// NOTE: These keys are now loaded from environment variables.
// Ensure you have a .env.local file with the correct values.
// FIX: Cast `import.meta` to `any` to access Vite environment variables without causing TypeScript errors.
// This is necessary because the default TS configuration is unaware of Vite's `import.meta.env`.
const firebaseConfig = {
  apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY,
  authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: (import.meta as any).env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase
// Using compat libraries to match the CDN scripts in index.html
if (!firebase.apps.length) {
    if (!firebaseConfig.apiKey) {
        console.error("Firebase config is missing. Make sure you have a .env.local file with your Firebase credentials.");
    } else {
        firebase.initializeApp(firebaseConfig);
    }
}

const auth = firebase.auth();
const db = firebase.firestore();

// --- Enable Offline Persistence ---
// This must be done before any other Firestore operations.
// It allows the app to work offline by caching data locally.
try {
    db.enablePersistence()
      .then(() => console.log("Offline persistence enabled."))
      .catch((err) => {
        if (err.code === 'failed-precondition') {
          console.warn("Multiple tabs open, persistence can only be enabled in one tab at a time.");
        } else if (err.code === 'unimplemented') {
          console.warn("The current browser does not support all of the features required to enable persistence.");
        }
      });
} catch (error) {
    console.error("Error enabling Firestore persistence:", error);
}
// ------------------------------------

const googleProvider = new firebase.auth.GoogleAuthProvider();

export { auth, db, googleProvider };