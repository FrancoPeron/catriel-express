import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Aviso de versión nueva del APK.
// Los APK se publican como releases en un repo público que tiene solo eso (el código sigue privado).
// Al abrir la app se pregunta a GitHub por el último release; no usa Firebase.
//
// Para publicar una versión:
//   1. Subir "version" en app.json (ej. 1.2.0) y armar el APK con EAS.
//   2. En el repo de releases, crear un release con el tag v1.2.0 y adjuntar el .apk.
// Las apps con una versión menor muestran el aviso con el botón para descargarlo.

export const RELEASES_REPO = 'FrancoPeron/catriel-express-releases';

export interface NuevaVersion {
  version: string;
  url: string;
  notas: string;
}

export const versionActual = (): string => Constants.expoConfig?.version || '0.0.0';

// "v1.10.0" > "1.9.2": se compara número por número.
export const esMasNueva = (candidata: string, actual: string): boolean => {
  const parse = (value: string) => value.replace(/^v/i, '').split('.').map(part => Number.parseInt(part, 10) || 0);
  const a = parse(candidata);
  const b = parse(actual);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0);
  }
  return false;
};

/** Devuelve la versión nueva si hay una para descargar; si no hay (o no se pudo consultar), null. Solo en Android. */
export const buscarNuevaVersion = async (): Promise<NuevaVersion | null> => {
  if (Platform.OS !== 'android') return null;
  try {
    const response = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) return null;
    const release = await response.json() as {
      tag_name?: string;
      body?: string;
      html_url?: string;
      assets?: { name: string; browser_download_url: string }[];
    };
    const version = (release.tag_name || '').replace(/^v/i, '');
    if (!version || !esMasNueva(version, versionActual())) return null;
    const apk = release.assets?.find(asset => asset.name.toLowerCase().endsWith('.apk'));
    const url = apk?.browser_download_url || release.html_url;
    return url ? { version, url, notas: (release.body || '').trim() } : null;
  } catch {
    // Sin conexión o GitHub no responde: se vuelve a intentar la próxima vez que se abra la app.
    return null;
  }
};
