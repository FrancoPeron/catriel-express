import NetInfo from '@react-native-community/netinfo';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  DocumentData,
  getDocs,
  onSnapshot,
  Unsubscribe,
  limit as firestoreLimit,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  startAfter,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import offlineStorage from './offlineStorage';
import { Encomienda, EstadoEnvio, Firma } from '../types';

const encomiendasCollection = collection(db, 'encomiendas');
const OFFLINE_QUEUE_KEY = 'offline-encomiendas-queue';
const ENCOMIENDAS_CACHE_KEY = 'catriel-express-encomiendas-cache';

export type OfflineAction =
  | { type: 'CREATE'; payload: Omit<Encomienda, 'id' | 'numeroComprobante'>; tempId: string }
  | { type: 'UPDATE'; payload: { id: string; changes: Partial<Encomienda> } }
  | { type: 'DELETE'; payload: { id: string } };

export type EncomiendaPage = {
  items: Encomienda[];
  cursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
};

const normalizeTimestamp = (value: unknown): Timestamp => {
  if (value instanceof Timestamp) return value;
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (value && typeof value === 'object' && 'seconds' in value && typeof value.seconds === 'number') {
    const nanoseconds = 'nanoseconds' in value && typeof value.nanoseconds === 'number' ? value.nanoseconds : 0;
    return new Timestamp(value.seconds, nanoseconds);
  }
  return Timestamp.now();
};

const isFirestoreUnavailable = (error: unknown): error is { code: string } =>
  !!error && typeof error === 'object' && 'code' in error && error.code === 'unavailable';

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

const isOffline = async () => {
  const network = await NetInfo.fetch();
  return !network.isConnected || network.isInternetReachable === false;
};

const getCachedEncomiendas = async (): Promise<Encomienda[]> => {
  const stored = await offlineStorage.getItem(ENCOMIENDAS_CACHE_KEY);
  return stored ? (JSON.parse(stored) as Encomienda[]).map(hydrateEncomienda) : [];
};

let cacheWrite = Promise.resolve();

const cacheEncomiendas = (updated: Encomienda[]) => {
  cacheWrite = cacheWrite.then(async () => {
    try {
      const cache = new Map((await getCachedEncomiendas()).filter(item => item.id).map(item => [item.id!, item]));
      updated.forEach(item => {
        if (item.id) cache.set(item.id, { ...cache.get(item.id), ...item });
      });
      await offlineStorage.setItem(ENCOMIENDAS_CACHE_KEY, JSON.stringify(Array.from(cache.values())));
    } catch (error) {
      console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
    }
  });
  return cacheWrite;
};

const updateCachedEncomienda = async (id: string, changes: Partial<Encomienda>) => {
  try {
    const cached = await getCachedEncomiendas();
    if (!cached.some(item => item.id === id)) return;
    await offlineStorage.setItem(
      ENCOMIENDAS_CACHE_KEY,
      JSON.stringify(cached.map(item => item.id === id ? { ...item, ...changes } : item)),
    );
  } catch (error) {
    console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
  }
};

const removeCachedEncomienda = async (id: string) => {
  try {
    const cached = await getCachedEncomiendas();
    await offlineStorage.setItem(ENCOMIENDAS_CACHE_KEY, JSON.stringify(cached.filter(item => item.id !== id)));
  } catch (error) {
    console.warn('No se pudo actualizar la caché offline de encomiendas:', error);
  }
};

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

export const getEncomiendas = async (maxItems = 50): Promise<Encomienda[]> => {
  const network = await NetInfo.fetch();
  if (!network.isConnected || network.isInternetReachable === false) {
    const cached = await getCachedEncomiendas();
    return maxItems > 0 ? cached.slice(0, maxItems) : cached;
  }
  const constraints: QueryConstraint[] = [orderBy('numeroComprobante', 'desc')];
  if (maxItems > 0) constraints.push(firestoreLimit(maxItems));
  let snapshot;
  try {
    snapshot = await getDocs(query(encomiendasCollection, ...constraints));
  } catch (error) {
    if (!isFirestoreUnavailable(error)) throw error;
    const cached = await getCachedEncomiendas();
    if (!cached.length) throw error;
    console.warn('Firestore no está disponible; se muestran las encomiendas guardadas en el dispositivo.');
    return maxItems > 0 ? cached.slice(0, maxItems) : cached;
  }
  const result = snapshot.docs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
  void cacheEncomiendas(result);
  return result;
};

const scanByEstado = async (
  maxItems: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  month: string | undefined,
  estado: EstadoEnvio,
): Promise<EncomiendaPage> => {
  const BATCH = 100;
  const base: QueryConstraint[] = [];
  if (month) {
    const [year, monthNumber] = month.split('-').map(Number);
    base.push(
      where('fechaCreacion', '>=', Timestamp.fromDate(new Date(year, monthNumber - 1, 1))),
      where('fechaCreacion', '<', Timestamp.fromDate(new Date(year, monthNumber, 1))),
    );
  }
  base.push(orderBy(month ? 'fechaCreacion' : 'numeroComprobante', 'desc'));
  const found: QueryDocumentSnapshot<DocumentData>[] = [];
  let position = cursor;
  let exhausted = false;
  // Se leen tandas hasta juntar una página más una (para saber si hay más) o llegar al final.
  while (found.length <= maxItems && !exhausted) {
    const snapshot = await getDocs(query(encomiendasCollection, ...base, ...(position ? [startAfter(position)] : []), firestoreLimit(BATCH)));
    for (const document of snapshot.docs) {
      if (document.data().estado === estado) found.push(document);
      if (found.length > maxItems) break;
    }
    exhausted = snapshot.docs.length < BATCH;
    position = snapshot.docs.at(-1) ?? position;
  }
  const pageDocs = found.slice(0, maxItems);
  const items = pageDocs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
  void cacheEncomiendas(items);
  return { items, cursor: pageDocs.at(-1) ?? cursor, hasMore: found.length > maxItems };
};

export const getEncomiendasPage = async (
  maxItems = 25,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
  month?: string,
  estado?: EstadoEnvio,
): Promise<EncomiendaPage> => {
  const constraints: QueryConstraint[] = [];
  // Cada pestaña (En camino, En entrega, Entregados) pide al servidor solo las suyas.
  if (estado) constraints.push(where('estado', '==', estado));
  if (month) {
    const [year, monthNumber] = month.split('-').map(Number);
    if (!year || !monthNumber || monthNumber < 1 || monthNumber > 12) {
      return { items: [], cursor: null, hasMore: false };
    }
    constraints.push(
      where('fechaCreacion', '>=', Timestamp.fromDate(new Date(year, monthNumber - 1, 1))),
      where('fechaCreacion', '<', Timestamp.fromDate(new Date(year, monthNumber, 1))),
    );
  }
  constraints.push(orderBy(month ? 'fechaCreacion' : 'numeroComprobante', 'desc'));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(firestoreLimit(maxItems + 1));
  const network = await NetInfo.fetch();
  if (!network.isConnected || network.isInternetReachable === false) {
    const cached = (await getCachedEncomiendas())
      .filter(item => !estado || item.estado === estado)
      .filter(item => !month || (() => {
        const date = item.fechaCreacion.toDate();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month;
      })())
      .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0));
    const items = cached.slice(0, maxItems);
    return { items, cursor: null, hasMore: false };
  }
  try {
    let snapshot;
    try {
      snapshot = await getDocs(query(encomiendasCollection, ...constraints));
    } catch (error) {
      // Filtrar por estado en el servidor necesita un índice compuesto en Firestore.
      // Mientras no exista, se recorren las encomiendas en orden y se filtra acá.
      if (!estado || (error as { code?: string })?.code !== 'failed-precondition') throw error;
      console.warn('Falta el índice de Firestore para filtrar por estado; se filtra en el dispositivo.');
      return await scanByEstado(maxItems, cursor, month, estado);
    }
    const pageDocs = snapshot.docs.slice(0, maxItems);
    const items = pageDocs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
    void cacheEncomiendas(items);
    return {
      items,
      cursor: pageDocs.at(-1) ?? cursor,
      hasMore: snapshot.docs.length > maxItems,
    };
  } catch (error) {
    if (!isFirestoreUnavailable(error)) throw error;
    if (cursor) return { items: [], cursor, hasMore: false };
    const cached = (await getCachedEncomiendas())
      .filter(item => !estado || item.estado === estado)
      .filter(item => !month || (() => {
        const date = item.fechaCreacion.toDate();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month;
      })())
      .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0));
    if (!cached.length) throw error;
    console.warn('Firestore no está disponible; se muestran las encomiendas guardadas en el dispositivo.');
    return { items: cached.slice(0, maxItems), cursor: null, hasMore: false };
  }
};

// Busca una encomienda por número en todo el historial. Cuesta una sola lectura (o ninguna si no existe),
// y usa el índice simple que Firestore crea solo. Sin conexión busca en las guardadas en el dispositivo.
export const getEncomiendaByNumero = async (numero: number): Promise<Encomienda | null> => {
  const fromCache = async () => (await getCachedEncomiendas()).find(item => item.numeroComprobante === numero) ?? null;
  const network = await NetInfo.fetch();
  if (!network.isConnected || network.isInternetReachable === false) return fromCache();
  try {
    const snapshot = await getDocs(query(encomiendasCollection, where('numeroComprobante', '==', numero), firestoreLimit(1)));
    const found = snapshot.docs[0];
    return found ? hydrateEncomienda({ id: found.id, ...found.data() } as Encomienda) : null;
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
): Unsubscribe => {
  let closed = false;
  let fromServer = false;
  const fromCache = async () => {
    const cached = (await getCachedEncomiendas())
      .filter(item => item.estado === estado)
      .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0));
    if (!closed && !fromServer) onData(cached);
  };
  const activeQuery = query(encomiendasCollection, where('estado', '==', estado), orderBy('numeroComprobante', 'desc'));
  const toItems = (docs: QueryDocumentSnapshot<DocumentData>[]) => docs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
  let live = false;
  // 1. Lo guardado en el dispositivo se muestra al instante (si hay algo guardado).
  // 2. Una consulta común trae lo del servidor enseguida; la escucha en vivo puede tardar en responder la primera vez.
  // 3. Cuando la escucha responde, toma el control y avisa cada cambio.
  void getCachedEncomiendas().then(cached => { if (cached.length) void fromCache(); });
  void getDocs(activeQuery)
    .then(snapshot => {
      if (closed || live) return;
      fromServer = true;
      onData(toItems(snapshot.docs));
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
      void cacheEncomiendas(items);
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
    const byDelivery = getDocs(query(
      encomiendasCollection,
      where('estado', '==', EstadoEnvio.Entregado),
      where('fechaEntrega', '>=', range[0]),
      where('fechaEntrega', '<', range[1]),
      orderBy('fechaEntrega', 'desc'),
    ));
    const byCreation = month <= LAST_MONTH_WITHOUT_DELIVERY_DATE
      ? getDocs(query(
        encomiendasCollection,
        where('estado', '==', EstadoEnvio.Entregado),
        where('fechaCreacion', '>=', range[0]),
        where('fechaCreacion', '<', range[1]),
        orderBy('fechaCreacion', 'desc'),
      ))
      : null;
    const byId = new Map<string, Encomienda>();
    for (const snapshot of await Promise.all([byDelivery, byCreation])) {
      snapshot?.docs.forEach(item => byId.set(item.id, hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda)));
    }
    const items = sortByDelivery(Array.from(byId.values()).filter(item => deliveredMonthOf(item) === month));
    void cacheEncomiendas(items);
    return items;
  } catch (error) {
    if (!isFirestoreUnavailable(error)) throw error;
    return fromCache();
  }
};

export const getEncomiendasByMonth = async (month: string): Promise<Encomienda[]> => {
  const result: Encomienda[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let hasMore = true;
  while (hasMore) {
    const page = await getEncomiendasPage(100, cursor, month);
    result.push(...page.items);
    cursor = page.cursor;
    hasMore = page.hasMore;
  }
  return result;
};

export const getEncomiendasByDateRange = async (start: Date, end: Date): Promise<Encomienda[]> => {
  const constraints: QueryConstraint[] = [
    where('fechaCreacion', '>=', Timestamp.fromDate(start)),
    where('fechaCreacion', '<=', Timestamp.fromDate(end)),
    orderBy('fechaCreacion', 'desc'),
  ];
  const snapshot = await getDocs(query(encomiendasCollection, ...constraints));
  const result = snapshot.docs.map(item => hydrateEncomienda({ id: item.id, ...item.data() } as Encomienda));
  void cacheEncomiendas(result);
  return result;
};

const cleanUndefined = <T extends Record<string, unknown>>(data: T): Partial<T> =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Partial<T>;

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
  if (!firma.separada || !id) return null;
  const key = `${id}/${tipo}`;
  const known = firmaImages.get(key);
  if (known) return known;
  const snapshot = await getDoc(firmaRef(id, tipo));
  const dataUrl = snapshot.exists() ? String(snapshot.data().dataUrl || '') : '';
  if (!dataUrl) return null;
  firmaImages.set(key, dataUrl);
  return dataUrl;
};

const deleteFirmas = async (id: string) => {
  await Promise.all((['entrega', 'recibo'] as const).map(tipo => deleteDoc(firmaRef(id, tipo)).catch(() => undefined)));
};

const createOnline = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  const last = await getDocs(query(encomiendasCollection, orderBy('numeroComprobante', 'desc'), firestoreLimit(1)));
  const lastNumber = last.empty ? 0 : Number(last.docs[0].data().numeroComprobante || 0);
  const result = doc(encomiendasCollection);
  const firmaEntrega = await storeFirmaApart(result.id, 'entrega', encomienda.firmaEntrega);
  await setDoc(result, cleanUndefined({
    ...encomienda,
    firmaEntrega,
    numeroComprobante: lastNumber + 1,
  }));
  await cacheEncomiendas([{
    ...encomienda,
    id: result.id,
    numeroComprobante: lastNumber + 1,
  }]);
  return result.id;
};

const updateOnline = async (id: string, changes: Partial<Encomienda>) => {
  const prepared: Partial<Encomienda> = { ...changes };
  if (changes.firmaEntrega) prepared.firmaEntrega = await storeFirmaApart(id, 'entrega', changes.firmaEntrega);
  if (changes.firmaRecibo) prepared.firmaRecibo = await storeFirmaApart(id, 'recibo', changes.firmaRecibo);
  const cleanChanges = cleanUndefined(prepared as Record<string, unknown>);
  await updateDoc(doc(db, 'encomiendas', id), cleanChanges);
  await updateCachedEncomienda(id, changes);
};

export const addEncomienda = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  const state = await NetInfo.fetch();
  if (!state.isConnected || state.isInternetReachable === false) {
    const tempId = `offline_${Date.now()}`;
    await addToOfflineQueue({ type: 'CREATE', payload: encomienda, tempId });
    return tempId;
  }
  return createOnline(encomienda);
};

export const updateEncomienda = async (id: string, data: Partial<Encomienda>): Promise<void> => {
  const state = await NetInfo.fetch();
  if (!state.isConnected || state.isInternetReachable === false) {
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
  const state = await NetInfo.fetch();
  if (!state.isConnected || state.isInternetReachable === false) {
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

export const syncOfflineChanges = async (): Promise<void> => {
  const state = await NetInfo.fetch();
  if (!state.isConnected || state.isInternetReachable === false) return;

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
