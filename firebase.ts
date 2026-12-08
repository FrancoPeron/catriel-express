// Conexión a Firebase en la web (SDK de JavaScript). En el teléfono se usa firebase.native.ts.
// Con el emulador configurado (EXPO_PUBLIC_EMULATOR_HOST) se conecta a la PC en lugar de al proyecto real.
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { app } from './firebaseConfig';
import { emulatorHost, EMULATOR_PORTS } from './emulatorConfig';

const auth = getAuth(app);
const db = getFirestore(app);
if (emulatorHost && !(globalThis as { __catrielEmulator?: boolean }).__catrielEmulator) {
  (globalThis as { __catrielEmulator?: boolean }).__catrielEmulator = true;
  connectAuthEmulator(auth, `http://${emulatorHost}:${EMULATOR_PORTS.auth}`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, EMULATOR_PORTS.firestore);
}

export { app, auth, db };
