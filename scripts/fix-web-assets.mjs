// Después de `expo export --platform web`: Expo deja las fuentes (íconos e Inter) en dist/assets/node_modules/...,
// y Cloudflare Pages no publica carpetas que se llamen node_modules. Sin esto la web muestra cuadraditos en vez de
// íconos y una letra con serifa. Se mueve la carpeta a dist/assets/vendor y se corrigen las rutas que la nombran.
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] || 'dist';
const from = join(dist, 'assets', 'node_modules');
const to = join(dist, 'assets', 'vendor');

if (!existsSync(from)) {
  console.log('fix-web-assets: no hay assets/node_modules, nada que mover.');
  process.exit(0);
}
renameSync(from, to);

const textFiles = [];
const walk = dir => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(js|html|css|json|map)$/.test(name)) textFiles.push(path);
  }
};
walk(dist);

let changed = 0;
for (const file of textFiles) {
  const text = readFileSync(file, 'utf8');
  const fixed = text.split('/assets/node_modules/').join('/assets/vendor/');
  if (fixed !== text) {
    writeFileSync(file, fixed);
    changed += 1;
  }
}
console.log(`fix-web-assets: assets/node_modules -> assets/vendor (${changed} archivos actualizados).`);
