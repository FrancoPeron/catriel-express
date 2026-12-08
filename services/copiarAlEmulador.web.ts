// Copia los datos reales al emulador de esta PC, para probar con clientes y números reales sin gastar cuota.
// Solo en desarrollo: con "npm start" (base real) y "npm run emuladores" abiertos, entrar a
// http://localhost:8081/?copiar-al-emulador con una cuenta de administrador.
// Cuesta 1 lectura por documento, una sola vez. No escribe nada en la base real.
// Las imágenes de las firmas no se copian (serían cientos de MB): las encomiendas copiadas se ven sin firma.
import type { User } from 'firebase/auth';
import { app } from '../firebase';
import { emulatorHost } from '../emulatorConfig';
import { showAlert } from '../components/native';

type RawDocument = { name: string; fields?: Record<string, unknown> };

const PAGE = 300;
const EMULATOR = 'http://127.0.0.1:8080';
const FIRMA_FIELDS = ['aclaracion', 'fecha', 'separada'];
const ENCOMIENDA_FIELDS = [
  'fechaCreacion', 'numeroComprobante', 'destinatario', 'domicilio', 'destinatarioTelefono', 'cantidad', 'contrareembolso',
  'remitente', 'remitenteDomicilio', 'remitenteTelefono', 'diceContener', 'valorDeclarado', 'observaciones',
  'pagoEn', 'abonoEn', 'precio', 'estado', 'recibioUsuario', 'entregoUsuario', 'fechaEntrega',
  ...['firmaEntrega', 'firmaRecibo'].flatMap(firma => FIRMA_FIELDS.map(field => `${firma}.${field}`)),
];

let running = false;

const readAll = async (token: string, collection: string, fields?: string[]): Promise<RawDocument[]> => {
  const base = `https://firestore.googleapis.com/v1/projects/${app.options.projectId}/databases/(default)/documents`;
  const documents: RawDocument[] = [];
  let last: string | null = null;
  for (;;) {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId: collection }],
      orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
      limit: PAGE,
      ...(fields ? { select: { fields: fields.map(fieldPath => ({ fieldPath })) } } : {}),
      ...(last ? { startAt: { values: [{ referenceValue: last }], before: false } } : {}),
    };
    const response = await fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!response.ok) throw new Error(`Lectura de ${collection}: ${response.status} ${await response.text()}`);
    const page = ((await response.json()) as { document?: RawDocument }[]).flatMap(row => (row.document ? [row.document] : []));
    documents.push(...page);
    console.log(`[copia] ${collection}: ${documents.length} leídos`);
    if (page.length < PAGE) return documents;
    last = page[page.length - 1].name;
  }
};

const writeAll = async (documents: RawDocument[]) => {
  for (let index = 0; index < documents.length; index += 400) {
    const writes = documents.slice(index, index + 400).map(document => ({ update: { name: document.name, fields: document.fields || {} } }));
    const response = await fetch(`${EMULATOR}/v1/projects/${app.options.projectId}/databases/(default)/documents:commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify({ writes }),
    });
    if (!response.ok) throw new Error(`Escritura en el emulador: ${response.status} ${await response.text()}`);
  }
};

export const copiarAlEmuladorSiSePidio = async (user: User): Promise<void> => {
  if (!__DEV__ || emulatorHost || running || typeof window === 'undefined') return;
  if (!new URLSearchParams(window.location.search).has('copiar-al-emulador')) return;
  running = true;
  // Se saca el pedido de la dirección para que recargar la página no vuelva a copiar (y a gastar lecturas).
  window.history.replaceState(null, '', window.location.pathname);
  try {
    await fetch(`${EMULATOR}/`).catch(() => { throw new Error('No encuentro el emulador. Abrí otra terminal con "npm run emuladores".'); });
    const token = await user.getIdToken();
    const encomiendas = await readAll(token, 'encomiendas', ENCOMIENDA_FIELDS);
    const users = await readAll(token, 'users');
    const contadores = await readAll(token, 'contadores').catch(() => [] as RawDocument[]);
    // Se borra lo que había en el emulador (los datos de prueba) para quedarse solo con la copia real.
    await fetch(`${EMULATOR}/emulator/v1/projects/${app.options.projectId}/databases/(default)/documents`, { method: 'DELETE' });
    await writeAll([...encomiendas, ...users, ...contadores]);
    const message = `Se copiaron ${encomiendas.length} encomiendas y ${users.length} usuarios al emulador (${encomiendas.length + users.length + contadores.length} lecturas).`;
    console.log(`[copia] ${message}`);
    showAlert('Copia lista', message);
  } catch (error) {
    console.error('[copia] Falló la copia al emulador:', error);
    showAlert('No se pudo copiar', error instanceof Error ? error.message : String(error));
  } finally {
    running = false;
  }
};
