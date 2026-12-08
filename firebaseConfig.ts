import { getApp, getApps, initializeApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const missingConfig = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key);

if (missingConfig.length > 0) {
  throw new Error(`Faltan variables de Firebase: ${missingConfig.join(', ')}`);
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Con EXPO_PUBLIC_EMULATOR_HOST la app usa los emuladores de Firebase de la PC (datos de prueba, sin gastar
// la cuota real). Lo pone "npm run dev:emulador"; sin esa variable se usa el proyecto real.
const emulatorHost = process.env.EXPO_PUBLIC_EMULATOR_HOST || '';
const EMULATOR_PORTS = { auth: 9099, firestore: 8080 } as const;

export { app, emulatorHost, EMULATOR_PORTS };
