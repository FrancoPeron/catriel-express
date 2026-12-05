import NetInfo from '@react-native-community/netinfo';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDocs,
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
});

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
  return queue.map(action => action.type === 'CREATE'
    ? { ...action, payload: { ...action.payload, fechaCreacion: normalizeTimestamp(action.payload.fechaCreacion) } }
    : action);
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

export const getEncomiendasPage = async (
  maxItems = 25,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
  month?: string,
): Promise<EncomiendaPage> => {
  const constraints: QueryConstraint[] = [];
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
      .filter(item => !month || (() => {
        const date = item.fechaCreacion.toDate();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month;
      })())
      .sort((a, b) => (b.numeroComprobante || 0) - (a.numeroComprobante || 0));
    const items = cached.slice(0, maxItems);
    return { items, cursor: null, hasMore: false };
  }
  try {
    const snapshot = await getDocs(query(encomiendasCollection, ...constraints));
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

const createOnline = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  const last = await getDocs(query(encomiendasCollection, orderBy('numeroComprobante', 'desc'), firestoreLimit(1)));
  const lastNumber = last.empty ? 0 : Number(last.docs[0].data().numeroComprobante || 0);
  const result = await addDoc(encomiendasCollection, cleanUndefined({
    ...encomienda,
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
  const cleanChanges = cleanUndefined(changes as Record<string, unknown>);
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
  await removeCachedEncomienda(id);
};

export const updateEncomiendaStatus = async (id: string, estado: EstadoEnvio, user: string): Promise<void> => {
  await updateEncomienda(id, {
    estado,
    ...(estado === EstadoEnvio.Entregado ? { entregoUsuario: user } : {}),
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
        await removeCachedEncomienda(action.payload.id);
      }
      await saveOfflineQueue(queue.slice(index + 1));
    } catch (error) {
      throw new Error(`No se pudo sincronizar el cambio offline ${index + 1} de ${queue.length}.`, { cause: error });
    }
  }
  await saveOfflineQueue([]);
};
