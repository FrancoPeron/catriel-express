// Copia el service worker y offline.html a dist/ después del build
const fs = require('fs');
const path = require('path');

const files = ['sw.js', 'offline.html'];
const srcDir = path.join(__dirname, '../public');
const destDir = path.join(__dirname, '../dist');

for (const file of files) {
  const src = path.join(srcDir, file);
  const dest = path.join(destDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`Copiado ${file} a dist/`);
  } else {
    console.warn(`No se encontró ${src}`);
  }
}
