// Script para actualizar el array LOCAL_ASSETS en public/sw.js con todos los archivos de dist/assets/
const fs = require('fs');
const path = require('path');

const DIST_ASSETS = path.join(__dirname, '../dist/assets');
const SW_PATH = path.join(__dirname, '../dist/sw.js');

// Archivos esenciales que siempre deben estar en cache
const ESSENTIALS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/logo.svg',
  '/logo-login.svg',
  '/logo-icon-pwa.svg',
  '/Comprobante.pdf'
];

function getAllFiles(dir, prefix = '/assets') {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllFiles(filePath, prefix + '/' + file));
    } else {
      results.push(prefix + '/' + file);
    }
  });
  return results;
}

function updateSW() {
  if (!fs.existsSync(DIST_ASSETS)) {
    console.error('No existe dist/assets. Ejecuta el build primero.');
    process.exit(1);
  }
  if (!fs.existsSync(SW_PATH)) {
    console.error('No existe dist/sw.js. Asegúrate de copiar el SW a dist/ después del build.');
    process.exit(1);
  }
  const assets = getAllFiles(DIST_ASSETS);
  const allAssets = ESSENTIALS.concat(assets);

  let swCode = fs.readFileSync(SW_PATH, 'utf8');
  swCode = swCode.replace(
    /const LOCAL_ASSETS = \[[\s\S]*?\];/,
    'const LOCAL_ASSETS = [\n  ' + allAssets.map(a => `'${a}'`).join(',\n  ') + '\n];'
  );
  fs.writeFileSync(SW_PATH, swCode, 'utf8');
  console.log('Actualizado LOCAL_ASSETS en public/sw.js con', allAssets.length, 'archivos.');
}

updateSW();
