import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { app, emulatorHost, EMULATOR_PORTS } from './firebaseConfig';

const auth = getAuth(app);
const db = getFirestore(app);
if (emulatorHost && !(globalThis as { __catrielEmulator?: boolean }).__catrielEmulator) {
  (globalThis as { __catrielEmulator?: boolean }).__catrielEmulator = true;
  connectAuthEmulator(auth, `http://${emulatorHost}:${EMULATOR_PORTS.auth}`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, EMULATOR_PORTS.firestore);
}

export { app, auth, db };
