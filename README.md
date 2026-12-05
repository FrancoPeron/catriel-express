# Catriel Express

App Expo para Android/iOS y web, migrada desde la versión React PWA. Mantiene la gestión de encomiendas, perfiles y permisos Firebase, filtros, estadísticas, firmas, comprobantes, exportación Excel y cambios offline pendientes.

## Configuración local

Requisitos: Node.js 20 o superior y npm.

1. Instalar dependencias: `npm ci`
2. Copiar `.env.example` a `.env` y completar la configuración Firebase y los IDs OAuth de Google.
3. Para probar la versión web, ejecutar `npm run web`. Para Android con Google Sign-In nativo, instalar el APK de desarrollo y ejecutar `npm run start:dev-client`.

Firebase Authentication debe tener habilitado Google. Para Android, registrá `com.catrielexpress.app` en Google/Firebase y configurá el SHA-1/SHA-256 del certificado de firma que use EAS. El inicio nativo usa el cliente OAuth web como `serverClientId` y el cliente Android debe corresponder al paquete y certificado de firma. Expo Go no incluye este módulo nativo; usá el APK de desarrollo. En web, el inicio de sesión usa el proveedor Google de Firebase, como la PWA original.

Las variables `EXPO_PUBLIC_*` se incluyen en el bundle del cliente; no pongas secretos de servidor en ellas. En builds remotos de EAS, configurá esas variables en el entorno EAS además de tu `.env` local.

## APK de prueba

El perfil `preview` de `eas.json` genera un APK de distribución interna; no publica en Cloudflare ni reemplaza la app productiva:

```sh
npx eas-cli login
npm run build:android:preview
```

Al terminar, EAS entrega un enlace para instalar el APK en un dispositivo Android. Una cuenta/proyecto EAS y credenciales Android válidas son necesarios para producir el instalador.

Para probar el login nativo mientras Metro entrega los cambios del proyecto, generá e instalá el APK con el perfil `development`:

```sh
npx eas-cli build --platform android --profile development
npm run start:dev-client
```

El APK de desarrollo se compila solo para `arm64-v8a` para reducir su tamaño; requiere un teléfono Android compatible con ARM de 64 bits. Este ajuste no cambia el perfil de producción ni sus arquitecturas.

Abrí el APK instalado y conectalo al servidor de desarrollo con el QR o la URL que muestra Metro. Si cambia el código nativo, las dependencias nativas o la configuración Expo, hay que generar e instalar otro APK.

## Web y Cloudflare Pages

`npm run build` genera el export web estático en `dist`, y `public/manifest.json` junto con `public/sw.js` mantienen la instalación PWA en navegadores compatibles. Cloudflare Pages puede seguir usando sus variables `VITE_FIREBASE_*`: Expo las adapta al compilar para conservar la configuración existente. El directorio de salida es `dist`.

Los cambios de esta migración están en una rama separada. No los integres en `main` hasta haber instalado y probado el APK y revisado el preview web: el proyecto de Cloudflare Pages publica automáticamente los cambios de `main` en producción. Los previews de ramas y el APK interno permiten validar sin modificar la producción.

## Comprobaciones

- `npm run typecheck`: valida los tipos TypeScript.
- `npm run build`: compila y exporta la versión web.
- `npx expo-doctor`: comprueba la configuración y compatibilidad del proyecto Expo.
