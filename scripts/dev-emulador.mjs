// Arranca Expo conectado a los emuladores de Firebase de esta PC (primero: "npm run emuladores").
// Usa la IP de la red local para que el celular también llegue a los emuladores.
// Uso: npm run dev:emulador            (Expo con el cliente de desarrollo)
//      npm run dev:emulador -- --web   (solo web)
import { spawn } from 'node:child_process';
import os from 'node:os';

const lanIp = () => {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) return net.address;
    }
  }
  return '127.0.0.1';
};

const extra = process.argv.slice(2);
// Solo web: alcanza con esta PC. Con el celular hace falta la IP de la red local.
const host = process.env.EMULATOR_HOST || (extra.includes('--web') ? '127.0.0.1' : lanIp());
const args = ['expo', 'start', '--clear', ...(extra.length ? extra : ['--dev-client'])];
console.log(`Emuladores en ${host} (auth 9099, firestore 8080, panel http://localhost:4000)`);
const child = spawn('npx', args, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, EXPO_PUBLIC_EMULATOR_HOST: host },
});
child.on('exit', code => process.exit(code ?? 0));
