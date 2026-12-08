import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { app } from './firebaseConfig';

let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error) {
  if (!(error instanceof Error) || !error.message.includes('already-initialized')) throw error;
  auth = getAuth(app);
}

// En React Native el canal de streaming de Firestore no funciona bien: las escuchas en vivo van por long polling.
// timeoutSeconds: cada pedido de long polling se cierra a los 5 s (en vez de 30), así los cambios llegan antes.
const db = initializeFirestore(app, { experimentalForceLongPolling: true, experimentalLongPollingOptions: { timeoutSeconds: 5 } });

export { app, auth, db };
