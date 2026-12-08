// En el teléfono se usa Firebase nativo (@react-native-firebase): conexión directa, copia en disco automática
// (la app abre con lo último que vio, aun sin señal) y la sesión queda guardada por Android.
// La configuración del proyecto sale de google-services.json, no de las variables EXPO_PUBLIC_FIREBASE_*.
import { getApp } from '@react-native-firebase/app';
import { connectAuthEmulator, getAuth } from '@react-native-firebase/auth';
import { connectFirestoreEmulator, getFirestore } from '@react-native-firebase/firestore';
import { emulatorHost, EMULATOR_PORTS } from './emulatorConfig';

const app = getApp();
const auth = getAuth(app);
const db = getFirestore(app);

if (emulatorHost && !(globalThis as { __catrielEmulator?: boolean }).__catrielEmulator) {
  (globalThis as { __catrielEmulator?: boolean }).__catrielEmulator = true;
  connectAuthEmulator(auth, `http://${emulatorHost}:${EMULATOR_PORTS.auth}`);
  connectFirestoreEmulator(db, emulatorHost, EMULATOR_PORTS.firestore);
}

export { app, auth, db };
