// Con EXPO_PUBLIC_EMULATOR_HOST la app usa los emuladores de Firebase de la PC (datos de prueba, sin gastar
// la cuota real). Lo pone "npm run dev:emulador"; sin esa variable se usa el proyecto real.
export const emulatorHost = process.env.EXPO_PUBLIC_EMULATOR_HOST || '';
export const EMULATOR_PORTS = { auth: 9099, firestore: 8080 } as const;
