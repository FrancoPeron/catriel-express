// Todo lo que lee y escribe encomiendas en Firestore.
//
// - Lecturas de una sola vez (estadísticas, búsquedas, entregadas del mes): por la API HTTP con solo los campos
//   de la lista (sin imágenes de firmas), con el SDK como respaldo.
// - Listas en vivo (En camino / En entrega): escuchas del SDK.
// - Sin conexión: se muestra la copia guardada en el dispositivo y los cambios esperan en una cola
//   que se envía al reconectar (syncOfflineChanges).
// - Las imágenes de las firmas nuevas se guardan aparte (encomiendas/{id}/firmas/{tipo}).
import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import {
  collection,
  count,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  DocumentData,
  getAggregateFromServer,
  getDocs,
  onSnapshot,
  Unsubscribe,
  limit as firestoreLimit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  runTransaction,
  sum,
  Timestamp,
  updateDoc,
  where,
} from '../lib/firestore';
import { db } from '../firebase';
import offlineStorage from './offlineStorage';
import { RestQuery, runRestQuery } from './firestoreRest';
import { AbonoEn, Encomienda, EstadoEnvio, Firma } from '../types';

// ---- Constantes y tipos ----

const encomiendasCollection = collection(db, 'encomiendas');
const OFFLINE_QUEUE_KEY = 'offline-encomiendas-queue';
// v3: las copias anteriores guardaban las imágenes de las firmas y llenaban el almacenamiento del teléfono
// (Android da ~6 MB). Se descartan una vez; la copia nueva nunca guarda imágenes.
const ENCOMIENDAS_CACHE_KEY = 'catriel-express-encomiendas-cache-v3';
const PREVIOUS_CACHE_KEY = 'catriel-express-encomiendas-cache-v2';
void offlineStorage.removeItem('catriel-express-encomiendas-cache').catch(() => undefined);

export type OfflineAction =
  | { type: 'CREATE'; payload: Omit<Encomienda, 'id' | 'numeroComprobante'>; tempId: string }
  | { type: 'UPDATE'; payload: { id: string; changes: Partial<Encomienda> } }
  | { type: 'DELETE'; payload: { id: string } };

// ---- Fechas e imágenes de firmas ----

// Las fechas llegan como Timestamp (SDK), Date o {seconds, nanoseconds} (JSON guardado): se dejan todas como Timestamp.
const normalizeTimestamp = (value: unknown): Timestamp => {
  if (value instanceof Timestamp) return value;
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (value && typeof value === 'object' && 'seconds' in value && typeof value.seconds === 'number') {
    const nanoseconds = 'nanoseconds' in value && typeof value.nanoseconds === 'number' ? value.nanoseconds : 0;
    return new Timestamp(value.seconds, nanoseconds);
  }
  return Timestamp.now();
};

// Campos que necesita una lista: todo menos las imágenes de las firmas (en las viejas pesan ~50 KB cada una).
const LIST_FIELDS = [
  'fechaCreacion', 'numeroComprobante', 'destinatario', 'domicilio', 'destinatarioTelefono', 'cantidad', 'contrareembolso',
  'remitente', 'remitenteDomicilio', 'remitenteTelefono', 'diceContener', 'valorDeclarado', 'observaciones',
  'pagoEn', 'abonoEn', 'precio', 'estado', 'recibioUsuario', 'entregoUsuario', 'fechaEntrega', 'modificaciones',
  ...['firmaEntrega', 'firmaRecibo'].flatMap(firma => ['aclaracion', 'fecha', 'separada'].map(field => `${firma}.${field}`)),
];
const markMissingImage = (firma?: Firma): Firma | undefined =>
  firma && !firma.dataUrl ? { ...firma, dataUrl: '', ...(firma.separada ? {} : { sinImagen: true }) } : firma;
const withoutImages = (item: Encomienda): Encomienda => ({
  ...item,
  ...(item.firmaEntrega ? { firmaEntrega: markMissingImage(item.firmaEntrega) } : {}),
  ...(item.firmaRecibo ? { firmaRecibo: markMissingImage(item.firmaRecibo) } : {}),
});
// Una firma sin su imagen descargada no se escribe: pisaría la imagen que está en el servidor.
const isImagelessFirma = (firma?: Firma) => !!firma && (firma.sinImagen || (!firma.dataUrl && !firma.separada));
const withoutImagelessFirmas = (changes: Partial<Encomienda>): Partial<Encomienda> => {
  const safe = { ...changes };
  if (isImagelessFirma(safe.firmaEntrega)) delete safe.firmaEntrega;
  if (isImagelessFirma(safe.firmaRecibo)) delete safe.firmaRecibo;
  return safe;
};

// ---- Consultas ----

// Lectura de una sola vez: primero por HTTP (rápido también en el teléfono); si falla, con el SDK.
const fastQuery = async (spec: RestQuery, fallback: () => Promise<Encomienda[]>): Promise<Encomienda[]> => {
  try {
    return (await runRestQuery<Encomienda>({ select: LIST_FIELDS, ...spec })).map(item => withoutImages(hydrateEncomienda(item)));
  } catch (error) {
    // Cuota diaria agotada: el SDK tampoco va a poder; se avisa como "sin servicio" para usar lo guardado.
    if (error instanceof Error && error.message === 'rest-429') throw Object.assign(new Error('Cuota de Firestore agotada'), { code: 'resource-exhausted' });
    console.warn('Consulta HTTP falló, se usa el SDK:', error);
    return fallback();
  }
};
const snapshotItems = (docs: QueryDocumentSnapshot<DocumentData>[]) =>
  docs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));

const isOffline = async () => {
  const network = await NetInfo.fetch();
  return !network.isConnected || network.isInternetReachable === false;
};

// Sin conexión o con la cuota diaria agotada: en los dos casos se muestra lo guardado en el dispositivo.
const isFirestoreUnavailable = (error: unknown): error is { code: string } =>
  !!error && typeof error === 'object' && 'code' in error && (error.code === 'unavailable' || error.code === 'resource-exhausted');

const hydrateEncomienda = (value: Encomienda): Encomienda => ({
  ...value,
  fechaCreacion: normalizeTimestamp(value.fechaCreacion),
  ...(value.fechaEntrega ? { fechaEntrega: normalizeTimestamp(value.fechaEntrega) } : {}),
});

// Fecha de entrega de una encomienda entregada (para ordenar). Las viejas no la tenían guardada:
// se usa la de la firma de quien la recibió y, si tampoco está, la de creación.
export const deliveryDate = (item: Encomienda): Date => {
  if (item.fechaEntrega) return item.fechaEntrega.toDate();
  const signed = item.firmaRecibo?.fecha ? new Date(item.firmaRecibo.fecha) : null;
  if (signed && !Number.isNaN(signed.getTime())) return signed;
  return item.fechaCreacion.toDate();
};

// Mes en el que aparece en "Entregados". Las entregadas antes de guardar la fecha de entrega
// se agrupan por mes de creación, que es por el único dato por el que se pueden pedir al servidor.
export const deliveredMonthOf = (item: Encomienda): string => {
  const date = item.fechaEntrega ? item.fechaEntrega.toDate() : item.fechaCreacion.toDate();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

// Último mes con entregadas sin fecha de entrega guardada (antes de este cambio). Hasta ese mes inclusive
// también se piden por fecha de creación; desde el siguiente alcanza con la fecha de entrega.
const LAST_MONTH_WITHOUT_DELIVERY_DATE = '2026-12';

const monthRange = (month: string): [Date, Date] | null => {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber || monthNumber < 1 || monthNumber > 12) return null;
  return [new Date(year, monthNumber - 1, 1), new Date(year, monthNumber, 1)];
};

// ---- Copia en el dispositivo (para trabajar sin conexión) ----

// Se lee del almacenamiento una sola vez y queda en memoria hasta que se vuelve a escribir.
let cachedRead: Promise<Encomienda[]> | null = null;
const getCachedEncomiendas = (): Promise<Encomienda[]> => {
  cachedRead ??= offlineStorage.getItem(ENCOMIENDAS_CACHE_KEY)
    .then(async stored => {
      if (stored) return (JSON.parse(stored) as Encomienda[]).map(hydrateEncomienda);
      // Primera vez con la v3: se aprovecha la copia anterior (si se puede leer), ya sin imágenes, y se borra.
      const previous = await offlineStorage.getItem(PREVIOUS_CACHE_KEY).catch(() => null);
      void offlineStorage.removeItem(PREVIOUS_CACHE_KEY).catch(() => undefined);
      if (!previous) return [];
      const items = (JSON.parse(previous) as Encomienda[]).map(hydrateEncomienda).map(slimForCache);
      void offlineStorage.setItem(ENCOMIENDAS_CACHE_KEY, JSON.stringify(items)).catch(() => undefined);
      return items;
    })
    .catch(error => { cachedRead = null; throw error; });
  return cachedRead;
};
const writeCache = async (items: Encomienda[]) => {
  cachedRead = Promise.resolve(items);
  try {
    await offlineStorage.setItem(ENCOMIENDAS_CACHE_KEY, JSON.stringify(items));
  } catch (error) {
    // Almacenamiento lleno: se borra la copia y se guarda una más chica.
    await offlineStorage.removeItem(ENCOMIENDAS_CACHE_KEY).catch(() => undefined);
    const smaller = items.slice(0, 150);
    cachedRead = Promise.resolve(smaller);
    await offlineStorage.setItem(ENCOMIENDAS_CACHE_KEY, JSON.stringify(smaller));
  }
};

let cacheWrite = Promise.resolve();

// La copia en el dispositivo es para trabajar sin conexión, no un archivo de todo el historial.
// Antes guardaba todas las encomiendas vistas con sus firmas y llegó a pesar cientos de MB, lo que trababa la app.
// Ahora guarda como máximo las más recientes y, de las entregadas, no guarda la imagen de las firmas.
const CACHE_LIMIT = 400;
const slimForCache = (item: Encomienda): Encomienda => {
  const strip = (firma?: Firma) => (firma?.dataUrl && !firma.separada ? { ...firma, dataUrl: '', separada: false, sinImagen: true } : firma);
  return { ...item, firmaEntrega: strip(item.firmaEntrega), firmaRecibo: strip(item.firmaRecibo) };
};
const trimCache = (items: Encomienda[]) => items
  .map(slimForCache)
  .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0))
  .slice(0, CACHE_LIMIT);

const cacheEncomiendas = (updated: Encomienda[]) => {
  cacheWrite = cacheWrite.then(async () => {
    try {
      const cache = new Map((await getCachedEncomiendas()).filter(item => item.id).map(item => [item.id!, item]));
      updated.forEach(item => {
        if (item.id) cache.set(item.id, { ...cache.get(item.id), ...item });
      });
      await writeCache(trimCache(Array.from(cache.values())));
    } catch (error) {
      console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
    }
  });
  return cacheWrite;
};

// Para lo que llega del servidor (listas, escuchas en vivo): junta todo lo que llega en unos segundos y lo
// guarda de una sola vez. Leer y reescribir la copia en cada actualización era lo que más trababa el teléfono.
const pendingCache = new Map<string, Encomienda>();
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
const cacheEncomiendasLater = (items: Encomienda[]) => {
  items.forEach(item => { if (item.id) pendingCache.set(item.id, item); });
  if (pendingTimer) return;
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    const batch = Array.from(pendingCache.values());
    pendingCache.clear();
    void cacheEncomiendas(batch);
  }, 3000);
};

const updateCachedEncomienda = async (id: string, changes: Partial<Encomienda>) => {
  try {
    const cached = await getCachedEncomiendas();
    if (!cached.some(item => item.id === id)) return;
    await writeCache(cached.map(item => item.id === id ? { ...item, ...changes } : item));
  } catch (error) {
    console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
  }
};

const removeCachedEncomienda = async (id: string) => {
  try {
    const cached = await getCachedEncomiendas();
    await writeCache(cached.filter(item => item.id !== id));
  } catch (error) {
    console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
  }
};

// ---- Cola de cambios hechos sin conexión ----

export const getOfflineQueue = async (): Promise<OfflineAction[]> => {
  const queueJson = await offlineStorage.getItem(OFFLINE_QUEUE_KEY);
  if (!queueJson) return [];
  const queue = JSON.parse(queueJson) as OfflineAction[];
  // La cola se guarda como JSON: las fechas vuelven como objetos comunes y hay que convertirlas otra vez.
  return queue.map(action => {
    if (action.type === 'CREATE') {
      return { ...action, payload: { ...action.payload, fechaCreacion: normalizeTimestamp(action.payload.fechaCreacion) } };
    }
    if (action.type === 'UPDATE' && action.payload.changes.fechaEntrega) {
      return { ...action, payload: { ...action.payload, changes: { ...action.payload.changes, fechaEntrega: normalizeTimestamp(action.payload.changes.fechaEntrega) } } };
    }
    return action;
  });
};

const saveOfflineQueue = (queue: OfflineAction[]) => offlineStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));

const addToOfflineQueue = async (action: OfflineAction) => {
  const queue = await getOfflineQueue();
  queue.push(action);
  await saveOfflineQueue(queue);
};

// ---- Lecturas ----

// Las consultas por nombre y por período se recuerdan 5 minutos: dos pantallas que piden lo mismo no leen dos veces.
const MEMO_MS = 5 * 60 * 1000;

// Busca una encomienda por número en todo el historial. Cuesta una sola lectura (o ninguna si no existe),
// y usa el índice simple que Firestore crea solo. Sin conexión busca en las guardadas en el dispositivo.
/** Remitentes y destinatarios de las encomiendas guardadas en el teléfono (para sugerir clientes sin consultar Firebase). */
export const getClientesGuardados = async (): Promise<{ nombre: string; domicilio: string; telefono: string; fecha: number }[]> => {
  const items = await getCachedEncomiendas().catch(() => [] as Encomienda[]);
  return items.flatMap(item => {
    const fecha = item.fechaCreacion?.toMillis?.() ?? 0;
    return [
      { nombre: (item.remitente || '').trim(), domicilio: (item.remitenteDomicilio || '').trim(), telefono: (item.remitenteTelefono || '').trim(), fecha },
      { nombre: (item.destinatario || '').trim(), domicilio: (item.domicilio || '').trim(), telefono: (item.destinatarioTelefono || '').trim(), fecha },
    ];
  }).filter(cliente => cliente.nombre.trim());
};

/** Precios de las encomiendas guardadas en el teléfono (para sugerir los más frecuentes). */
export const getPreciosGuardados = async (): Promise<number[]> =>
  (await getCachedEncomiendas().catch(() => [] as Encomienda[])).map(item => Number(item.precio) || 0).filter(precio => precio > 0);

export const getEncomiendaByNumero = async (numero: number): Promise<Encomienda | null> => {
  const fromCache = async () => (await getCachedEncomiendas()).find(item => item.numeroComprobante === numero) ?? null;
  if (await isOffline()) return fromCache();
  try {
    const [found] = await fastQuery(
      { collection: 'encomiendas', where: [{ field: 'numeroComprobante', op: 'EQUAL', value: numero }], limit: 1 },
      async () => snapshotItems((await getDocs(query(encomiendasCollection, where('numeroComprobante', '==', numero), firestoreLimit(1)))).docs),
    );
    return found ?? null;
  } catch (error) {
    if (!isFirestoreUnavailable(error)) throw error;
    return fromCache();
  }
};

// En vivo: todas las encomiendas de un estado activo (En camino / En entrega), de la más nueva a la más vieja.
// Al suscribirse se lee una vez cada una; después solo se lee lo que cambia. Sin conexión se usan las guardadas.
export const subscribeEncomiendasByEstado = (
  estado: EstadoEnvio,
  onData: (items: Encomienda[]) => void,
  onError: (error: unknown) => void,
  // Cuántas traer (las de número más alto). Sin límite trae todas: En camino tiene miles y costaba miles de lecturas.
  maxItems?: number,
): Unsubscribe => {
  let closed = false;
  let fromServer = false;
  const fromCache = async () => {
    const cached = (await getCachedEncomiendas())
      .filter(item => item.estado === estado)
      .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0));
    if (!closed && !fromServer) onData(cached);
  };
  const activeQuery = query(
    encomiendasCollection,
    where('estado', '==', estado),
    orderBy('numeroComprobante', 'desc'),
    ...(maxItems ? [firestoreLimit(maxItems)] : []),
  );
  const toItems = (docs: QueryDocumentSnapshot<DocumentData>[]) => docs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
  let live = false;
  // 1. Lo guardado en el dispositivo se muestra al instante (si hay algo guardado).
  // 2. En la web, una consulta común trae lo del servidor enseguida; la escucha en vivo puede tardar la primera vez.
  //    En el teléfono no hace falta: el SDK nativo responde al instante con su copia en disco y después
  //    solo baja lo que cambió (una consulta extra serían lecturas de más).
  // 3. Cuando la escucha responde, toma el control y avisa cada cambio.
  void getCachedEncomiendas().then(cached => { if (cached.length) void fromCache(); });
  if (Platform.OS === 'web') void fastQuery(
    { collection: 'encomiendas', where: [{ field: 'estado', op: 'EQUAL', value: estado }], orderBy: { field: 'numeroComprobante', direction: 'DESCENDING' }, ...(maxItems ? { limit: maxItems } : {}) },
    async () => toItems((await getDocs(activeQuery)).docs),
  )
    .then(items => {
      if (closed || live) return;
      fromServer = true;
      cacheEncomiendasLater(items);
      onData(items);
    })
    .catch(error => {
      if (!live && isFirestoreUnavailable(error)) void fromCache();
    });
  const unsubscribe = onSnapshot(
    activeQuery,
    snapshot => {
      // Sin conexión la escucha responde con lo que tenga en memoria; eso no reemplaza a lo del servidor.
      if (snapshot.metadata.fromCache && !snapshot.docs.length) return;
      live = true;
      fromServer = true;
      const items = toItems(snapshot.docs);
      cacheEncomiendasLater(items);
      if (!closed) onData(items);
    },
    error => {
      if (isFirestoreUnavailable(error)) void fromCache();
      else onError(error);
    },
  );
  return () => {
    closed = true;
    unsubscribe();
  };
};

// Búsqueda por nombre en el servidor, para encontrar encomiendas que no están cargadas en la lista
// (En camino trae solo las más recientes). Firestore solo busca por cómo empieza el texto y distingue
// mayúsculas, así que se prueba lo escrito, con la primera letra mayúscula, en Mayúsculas Por Palabra y todo
// en mayúsculas, en remitente y destinatario. Hasta 20 por consulta; cada búsqueda se recuerda 5 minutos.
const SEARCH_FIELDS = ['destinatario', 'remitente'] as const;
const searchMemo = new Map<string, { at: number; items: Promise<Encomienda[]> }>();
export const searchEncomiendasByNombre = (term: string): Promise<Encomienda[]> => {
  const clean = term.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || /^\d+$/.test(clean)) return Promise.resolve([]);
  // \uf8ff es el último carácter posible: "hasta value + \uf8ff" = todo lo que empieza con value.
  const upTo = (value: string) => `${value}\uf8ff`;
  const key = clean.toLocaleLowerCase('es-AR');
  const memo = searchMemo.get(key);
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.items;
  const lower = clean.toLocaleLowerCase('es-AR');
  const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('es-AR') + text.slice(1);
  const variants = [...new Set([
    clean,
    capitalize(lower),
    lower.split(' ').map(capitalize).join(' '),
    clean.toLocaleUpperCase('es-AR'),
  ])];
  const items = Promise.all(SEARCH_FIELDS.flatMap(field => variants.map(value => fastQuery(
    {
      collection: 'encomiendas',
      where: [
        { field, op: 'GREATER_THAN_OR_EQUAL', value },
        { field, op: 'LESS_THAN', value: upTo(value) },
      ],
      orderBy: { field, direction: 'ASCENDING' },
      limit: 20,
    },
    async () => snapshotItems((await getDocs(query(
      encomiendasCollection,
      where(field, '>=', value),
      where(field, '<', upTo(value)),
      orderBy(field),
      firestoreLimit(20),
    ))).docs),
  ))))
    .then(results => [...new Map(results.flat().map(item => [item.id, item])).values()])
    .catch(error => {
      searchMemo.delete(key);
      throw error;
    });
  searchMemo.set(key, { at: Date.now(), items });
  return items;
};

// Para "tirar para refrescar" en En camino / En entrega: vuelve a pedir la lista al servidor.
export const fetchEncomiendasByEstado = async (estado: EstadoEnvio, maxItems?: number): Promise<Encomienda[]> => {
  const items = await fastQuery(
    { collection: 'encomiendas', where: [{ field: 'estado', op: 'EQUAL', value: estado }], orderBy: { field: 'numeroComprobante', direction: 'DESCENDING' }, ...(maxItems ? { limit: maxItems } : {}) },
    async () => snapshotItems((await getDocs(query(
      encomiendasCollection,
      where('estado', '==', estado),
      orderBy('numeroComprobante', 'desc'),
      ...(maxItems ? [firestoreLimit(maxItems)] : []),
    ))).docs),
  );
  cacheEncomiendasLater(items);
  return items;
};

// Entregadas en un mes, según la fecha de entrega, de la última a la primera.
export const getEntregadosByMonth = async (month: string): Promise<Encomienda[]> => {
  const range = monthRange(month);
  if (!range) return [];
  const [start, end] = range;
  const sortByDelivery = (items: Encomienda[]) => items.sort((a, b) => deliveryDate(b).getTime() - deliveryDate(a).getTime());
  const fromCache = async () => sortByDelivery((await getCachedEncomiendas())
    .filter(item => item.estado === EstadoEnvio.Entregado && deliveredMonthOf(item) === month));
  if (await isOffline()) return fromCache();
  try {
    const range = [Timestamp.fromDate(start), Timestamp.fromDate(end)] as const;
    const byField = (field: 'fechaEntrega' | 'fechaCreacion') => fastQuery(
      {
        collection: 'encomiendas',
        where: [
          { field: 'estado', op: 'EQUAL', value: EstadoEnvio.Entregado },
          { field, op: 'GREATER_THAN_OR_EQUAL', value: range[0] },
          { field, op: 'LESS_THAN', value: range[1] },
        ],
        orderBy: { field, direction: 'DESCENDING' },
      },
      async () => snapshotItems((await getDocs(query(
        encomiendasCollection,
        where('estado', '==', EstadoEnvio.Entregado),
        where(field, '>=', range[0]),
        where(field, '<', range[1]),
        orderBy(field, 'desc'),
      ))).docs),
    );
    const byId = new Map<string, Encomienda>();
    const results = await Promise.all([
      byField('fechaEntrega'),
      month <= LAST_MONTH_WITHOUT_DELIVERY_DATE ? byField('fechaCreacion') : Promise.resolve([]),
    ]);
    results.flat().forEach(item => byId.set(item.id!, item));
    const items = sortByDelivery(Array.from(byId.values()).filter(item => deliveredMonthOf(item) === month));
    cacheEncomiendasLater(items);
    return items;
  } catch (error) {
    if (!isFirestoreUnavailable(error)) throw error;
    return fromCache();
  }
};

// Para estadísticas y empleados: sin imágenes de firmas, y si dos pantallas piden lo mismo en poco tiempo
// (o se vuelve a abrir la sección) se reutiliza la respuesta en vez de volver a leer cientos de documentos.
// No se guarda en el dispositivo: llenaba el almacenamiento del teléfono.
const rangeMemo = new Map<string, { at: number; items: Promise<Encomienda[]> }>();
/** Olvida lo guardado para que la próxima consulta lea de nuevo (al recargar una sección). */
export const forgetEncomiendasByDateRange = () => rangeMemo.clear();
export const getEncomiendasByDateRange = async (start: Date, end: Date): Promise<Encomienda[]> => {
  // "Hasta ahora" (Estadísticas y Empleados piden el mes hasta este momento) cuenta como la misma consulta.
  const untilNow = Math.abs(Date.now() - end.getTime()) < MEMO_MS;
  const key = `${start.getTime()}|${untilNow ? 'now' : end.getTime()}`;
  const known = rangeMemo.get(key);
  if (known && Date.now() - known.at < MEMO_MS) return known.items;
  const items = fastQuery(
    {
      collection: 'encomiendas',
      where: [
        { field: 'fechaCreacion', op: 'GREATER_THAN_OR_EQUAL', value: Timestamp.fromDate(start) },
        { field: 'fechaCreacion', op: 'LESS_THAN_OR_EQUAL', value: Timestamp.fromDate(end) },
      ],
      orderBy: { field: 'fechaCreacion', direction: 'DESCENDING' },
    },
    async () => snapshotItems((await getDocs(query(
      encomiendasCollection,
      where('fechaCreacion', '>=', Timestamp.fromDate(start)),
      where('fechaCreacion', '<=', Timestamp.fromDate(end)),
      orderBy('fechaCreacion', 'desc'),
    ))).docs).map(withoutImages),
  );
  rangeMemo.set(key, { at: Date.now(), items });
  items.catch(() => rangeMemo.delete(key));
  return items;
};

// Totales de cobro de un período, calculados por el servidor: cuesta 1 lectura cada 1000 encomiendas
// (en vez de 1 por encomienda). Si falta el índice o algo falla, se calculan con la lista como antes.
export type ResumenCobros = {
  total: number; count: number;
  cash: number; cashCount: number;
  transfer: number; transferCount: number;
  account: number; accountCount: number;
};
export const summarizeCobros = (items: Encomienda[]): ResumenCobros => {
  const add = (list: Encomienda[]) => list.reduce((total, item) => total + (Number(item.precio) || 0), 0);
  const by = (abono: AbonoEn) => items.filter(item => item.abonoEn === abono);
  return {
    total: add(items), count: items.length,
    cash: add(by(AbonoEn.Efectivo)), cashCount: by(AbonoEn.Efectivo).length,
    transfer: add(by(AbonoEn.Transferencia)), transferCount: by(AbonoEn.Transferencia).length,
    account: add(by(AbonoEn.CuentaCorriente)), accountCount: by(AbonoEn.CuentaCorriente).length,
  };
};
export const getResumenCobros = async (start: Date, end: Date): Promise<ResumenCobros> => {
  const range = [where('fechaCreacion', '>=', Timestamp.fromDate(start)), where('fechaCreacion', '<', Timestamp.fromDate(end))];
  const totals = async (abono?: AbonoEn) => {
    const constraints = abono ? [where('abonoEn', '==', abono), ...range] : range;
    const snapshot = await getAggregateFromServer(query(encomiendasCollection, ...constraints), { count: count(), total: sum('precio') });
    const data = snapshot.data();
    return { count: Number(data.count) || 0, total: Number(data.total) || 0 };
  };
  try {
    const [all, cash, transfer, account] = await Promise.all([
      totals(), totals(AbonoEn.Efectivo), totals(AbonoEn.Transferencia), totals(AbonoEn.CuentaCorriente),
    ]);
    return {
      total: all.total, count: all.count,
      cash: cash.total, cashCount: cash.count,
      transfer: transfer.total, transferCount: transfer.count,
      account: account.total, accountCount: account.count,
    };
  } catch (error) {
    console.warn('No se pudieron sumar los cobros en el servidor; se calculan con la lista:', error);
    return summarizeCobros(await getEncomiendasByDateRange(start, end));
  }
};

// ---- Firmas ----
// Las firmas nuevas guardan la imagen en un registro aparte (encomiendas/{id}/firmas/{tipo}) y en la encomienda
// queda solo quién firmó y cuándo. Así las listas no bajan imágenes. Las firmas viejas siguen dentro de la
// encomienda y se leen como siempre. Si no se puede guardar aparte (por ejemplo, por las reglas de Firestore),
// la firma se guarda dentro de la encomienda como antes: nunca se pierde.
type FirmaTipo = 'entrega' | 'recibo';
const firmaRef = (id: string, tipo: FirmaTipo) => doc(db, 'encomiendas', id, 'firmas', tipo);
const firmaImages = new Map<string, string>();

const storeFirmaApart = async (id: string, tipo: FirmaTipo, firma: Firma | undefined): Promise<Firma | undefined> => {
  if (!firma?.dataUrl) return firma;
  try {
    await setDoc(firmaRef(id, tipo), { dataUrl: firma.dataUrl, fecha: firma.fecha });
    firmaImages.set(`${id}/${tipo}`, firma.dataUrl);
    return { aclaracion: firma.aclaracion, fecha: firma.fecha, dataUrl: '', separada: true };
  } catch (error) {
    console.warn('No se pudo guardar la firma aparte; queda dentro de la encomienda.', error);
    return firma;
  }
};

// Imagen de una firma, esté dentro de la encomienda (viejas) o aparte (nuevas). Las de aparte cuestan una lectura
// la primera vez y después quedan en memoria.
export const getFirmaImage = async (id: string | undefined, tipo: FirmaTipo, firma: Firma | undefined): Promise<string | null> => {
  if (!firma) return null;
  if (firma.dataUrl) return firma.dataUrl;
  if (!id) return null;
  const key = `${id}/${tipo}`;
  const known = firmaImages.get(key);
  if (known) return known;
  let dataUrl = '';
  if (firma.separada) {
    const snapshot = await getDoc(firmaRef(id, tipo));
    dataUrl = snapshot.exists() ? String(snapshot.data().dataUrl || '') : '';
  } else {
    // Vieja, con la imagen dentro de la encomienda, que se cargó sin imágenes: se trae la encomienda.
    const snapshot = await getDoc(doc(db, 'encomiendas', id));
    const field = tipo === 'entrega' ? 'firmaEntrega' : 'firmaRecibo';
    dataUrl = snapshot.exists() ? String(snapshot.data()[field]?.dataUrl || '') : '';
  }
  if (!dataUrl) return null;
  firmaImages.set(key, dataUrl);
  return dataUrl;
};

const deleteFirmas = async (id: string) => {
  await Promise.all((['entrega', 'recibo'] as const).map(tipo => deleteDoc(firmaRef(id, tipo)).catch(() => undefined)));
};

// ---- Escrituras ----

// Firestore no acepta campos undefined.
const cleanUndefined = <T extends Record<string, unknown>>(data: T): Partial<T> =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Partial<T>;

// Número de comprobante: un contador en contadores/encomiendas que se suma dentro de una transacción,
// junto con la encomienda nueva. Si dos personas cargan a la vez, Firestore reintenta una y cada una
// recibe un número distinto. La primera vez el contador arranca desde el último número guardado.
const counterRef = doc(db, 'contadores', 'encomiendas');
const lastSavedNumber = async () => {
  const last = await getDocs(query(encomiendasCollection, orderBy('numeroComprobante', 'desc'), firestoreLimit(1)));
  return last.empty ? 0 : Number(last.docs[0].data().numeroComprobante || 0);
};
const isPermissionDenied = (error: unknown) =>
  !!error && typeof error === 'object' && 'code' in error && String(error.code).endsWith('permission-denied');

// Siguiente número: el mayor entre el contador y la última encomienda guardada, más 1, en una transacción con el
// contador (dos personas con la app nueva nunca reciben el mismo). Se mira la última guardada porque la web de la
// rama main sigue numerando con "última + 1" sin tocar el contador: así sus números se respetan.
// Tipo de la transacción tomado de runTransaction: sirve igual con el SDK web y el nativo.
type FirestoreTransaction = Parameters<Parameters<typeof runTransaction>[1]>[0];
const nextNumber = async (write: (transaction: FirestoreTransaction, numero: number) => void): Promise<number> => {
  const lastSaved = await lastSavedNumber();
  return runTransaction(db, async transaction => {
    const current = await transaction.get(counterRef);
    const next = Math.max(current.exists() ? Number(current.data()?.ultimo || 0) : 0, lastSaved) + 1;
    transaction.set(counterRef, { ultimo: next });
    write(transaction, next);
    return next;
  });
};

// La web vieja no participa de la transacción: si justo en el mismo instante tomó el mismo número, la encomienda
// recién creada acá se pasa al siguiente libre (la de la web vieja conserva el suyo). Cuesta 1 lectura.
const MAX_RENUMERACIONES = 3;
const avoidDuplicate = async (id: string, numero: number): Promise<number> => {
  let actual = numero;
  for (let intento = 0; intento < MAX_RENUMERACIONES; intento += 1) {
    const same = await getDocs(query(encomiendasCollection, where('numeroComprobante', '==', actual), firestoreLimit(3)));
    if (same.docs.every(item => item.id === id)) return actual;
    console.warn(`El número ${actual} ya lo usó otra encomienda; se pasa al siguiente.`);
    actual = await nextNumber((transaction, next) => transaction.update(doc(db, 'encomiendas', id), { numeroComprobante: next }));
  }
  return actual;
};

const createOnline = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  const result = doc(encomiendasCollection);
  const firmaEntrega = await storeFirmaApart(result.id, 'entrega', encomienda.firmaEntrega);
  const data = (numero: number) => cleanUndefined({ ...encomienda, firmaEntrega, numeroComprobante: numero });
  let numero: number;
  try {
    numero = await nextNumber((transaction, next) => transaction.set(result, data(next)));
    numero = await avoidDuplicate(result.id, numero);
  } catch (error) {
    // Las reglas de seguridad todavía no permiten el contador: se usa la forma anterior para no frenar la carga.
    if (!isPermissionDenied(error)) throw error;
    console.warn('Sin permiso para el contador de números; se usa el último número guardado.');
    numero = (await lastSavedNumber()) + 1;
    await setDoc(result, data(numero));
  }
  await cacheEncomiendas([{ ...encomienda, id: result.id, numeroComprobante: numero }]);
  return result.id;
};

const updateOnline = async (id: string, changes: Partial<Encomienda>) => {
  const prepared: Partial<Encomienda> = withoutImagelessFirmas(changes);
  if (prepared.firmaEntrega) prepared.firmaEntrega = await storeFirmaApart(id, 'entrega', prepared.firmaEntrega);
  if (prepared.firmaRecibo) prepared.firmaRecibo = await storeFirmaApart(id, 'recibo', prepared.firmaRecibo);
  const cleanChanges = cleanUndefined(prepared as Record<string, unknown>);
  await updateDoc(doc(db, 'encomiendas', id), cleanChanges);
  await updateCachedEncomienda(id, changes);
};

// Las funciones públicas: con conexión escriben en Firestore; sin conexión dejan el cambio en la cola.
export const addEncomienda = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  if (await isOffline()) {
    const tempId = `offline_${Date.now()}`;
    await addToOfflineQueue({ type: 'CREATE', payload: encomienda, tempId });
    return tempId;
  }
  return createOnline(encomienda);
};

export const updateEncomienda = async (id: string, changes: Partial<Encomienda>): Promise<void> => {
  const data = withoutImagelessFirmas(changes);
  if (await isOffline()) {
    if (id.startsWith('offline_')) {
      const queue = await getOfflineQueue();
      const index = queue.findIndex(action => action.type === 'CREATE' && action.tempId === id);
      if (index >= 0 && queue[index].type === 'CREATE') {
        queue[index] = {
          ...queue[index],
          payload: { ...queue[index].payload, ...data } as Omit<Encomienda, 'id' | 'numeroComprobante'>,
        };
        await saveOfflineQueue(queue);
      }
    } else {
      await addToOfflineQueue({ type: 'UPDATE', payload: { id, changes: data } });
    }
    return;
  }
  await updateOnline(id, data);
};

export const deleteEncomienda = async (id: string): Promise<void> => {
  if (await isOffline()) {
    if (id.startsWith('offline_')) {
      const queue = (await getOfflineQueue()).filter(action => !(action.type === 'CREATE' && action.tempId === id));
      await saveOfflineQueue(queue);
    } else {
      await addToOfflineQueue({ type: 'DELETE', payload: { id } });
    }
    return;
  }
  await deleteDoc(doc(db, 'encomiendas', id));
  await deleteFirmas(id);
  await removeCachedEncomienda(id);
};

export const updateEncomiendaStatus = async (id: string, estado: EstadoEnvio, user: string): Promise<void> => {
  await updateEncomienda(id, {
    estado,
    ...(estado === EstadoEnvio.Entregado ? { entregoUsuario: user, fechaEntrega: Timestamp.now() } : {}),
  });
};

export const updateEncomiendaFirma = async (id: string, firma: Firma, type: 'entrega' | 'recibo'): Promise<void> => {
  await updateEncomienda(id, { [type === 'entrega' ? 'firmaEntrega' : 'firmaRecibo']: firma });
};

// Envía, en orden, los cambios que se hicieron sin conexión. Si uno falla, quedan en la cola los que faltan.
export const syncOfflineChanges = async (): Promise<void> => {
  if (await isOffline()) return;

  const queue = await getOfflineQueue();
  for (let index = 0; index < queue.length; index += 1) {
    const action = queue[index];
    try {
      if (action.type === 'CREATE') {
        await createOnline(action.payload);
      } else if (action.type === 'UPDATE') {
        await updateOnline(action.payload.id, action.payload.changes);
      } else {
        await deleteDoc(doc(db, 'encomiendas', action.payload.id));
        await deleteFirmas(action.payload.id);
        await removeCachedEncomienda(action.payload.id);
      }
      await saveOfflineQueue(queue.slice(index + 1));
    } catch (error) {
      throw new Error(`No se pudo sincronizar el cambio offline ${index + 1} de ${queue.length}.`, { cause: error });
    }
  }
  await saveOfflineQueue([]);
};
