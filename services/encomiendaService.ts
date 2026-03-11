import { db } from '../firebase';
import { Encomienda, EstadoEnvio, Firma } from '../types';
import firebase from 'firebase/compat/app';

const encomiendasCollection = db.collection('encomiendas');
const OFFLINE_QUEUE_KEY = 'offline-encomiendas-queue';

// --- Offline Queue Management ---
type OfflineAction = 
    | { type: 'CREATE'; payload: Omit<Encomienda, 'id' | 'numeroComprobante'>; tempId: string }
    | { type: 'UPDATE'; payload: { id: string; changes: Partial<Encomienda> } }
    | { type: 'DELETE'; payload: { id: string } };

export const getOfflineQueue = (): OfflineAction[] => {
    const queueJson = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return queueJson ? JSON.parse(queueJson) : [];
};

const saveOfflineQueue = (queue: OfflineAction[]) => {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
};

const addToOfflineQueue = (action: OfflineAction) => {
    const queue = getOfflineQueue();
    queue.push(action);
    saveOfflineQueue(queue);
};

// --- Service Functions ---

export const getEncomiendas = async (limit: number = 50): Promise<Encomienda[]> => {
  let query = encomiendasCollection.orderBy('numeroComprobante', 'desc');
  if (limit > 0) {
      query = query.limit(limit);
  }
  // Use { source: 'cache' } for faster initial load, but it might not be the latest
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  } as Encomienda));
};

export const getEncomiendasByMonth = async (month: string): Promise<Encomienda[]> => {
  const [yearRaw, monthRaw] = month.split('-').map(Number);

  if (!yearRaw || !monthRaw || monthRaw < 1 || monthRaw > 12) {
    return [];
  }

  const startDate = new Date(yearRaw, monthRaw - 1, 1, 0, 0, 0, 0);
  const endDate = new Date(yearRaw, monthRaw, 1, 0, 0, 0, 0);

  const startTimestamp = firebase.firestore.Timestamp.fromDate(startDate);
  const endTimestamp = firebase.firestore.Timestamp.fromDate(endDate);

  const snapshot = await encomiendasCollection
    .where('fechaCreacion', '>=', startTimestamp)
    .where('fechaCreacion', '<', endTimestamp)
    .orderBy('fechaCreacion', 'desc')
    .get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  } as Encomienda));
};

export const addEncomienda = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  if (!navigator.onLine) {
    const tempId = `offline_${Date.now()}`;
    addToOfflineQueue({ type: 'CREATE', payload: encomienda, tempId });
    console.log("Offline: Encomienda queued for creation.", tempId);
    return tempId;
  }

  // Server-side numbering logic remains the same
  const lastEncomiendaSnapshot = await encomiendasCollection.orderBy('numeroComprobante', 'desc').limit(1).get();
  let newNumeroComprobante = 1;
  if (!lastEncomiendaSnapshot.empty) {
    const lastEncomienda = lastEncomiendaSnapshot.docs[0].data() as Encomienda;
    newNumeroComprobante = (lastEncomienda.numeroComprobante || 0) + 1;
  }
  
  const encomiendaConNumero = {
    ...encomienda,
    numeroComprobante: newNumeroComprobante,
  };

  // FIX: Remove undefined fields before sending to Firestore
  Object.keys(encomiendaConNumero).forEach(key => (encomiendaConNumero as any)[key] === undefined && delete (encomiendaConNumero as any)[key]);

  const docRef = await encomiendasCollection.add(encomiendaConNumero);
  return docRef.id;
};

export const updateEncomienda = async (id: string, data: Partial<Encomienda>): Promise<void> => {
  if (!navigator.onLine) {
    if (id.startsWith('offline_')) {
      // Handle updating an item that hasn't been synced yet
      const queue = getOfflineQueue();
      const actionIndex = queue.findIndex(action => action.type === 'CREATE' && action.tempId === id);
      if (actionIndex > -1) {
        // @ts-ignore
        queue[actionIndex].payload = { ...queue[actionIndex].payload, ...data };
        saveOfflineQueue(queue);
        console.log("Offline: Queued encomienda updated.", id);
      }
    } else {
      addToOfflineQueue({ type: 'UPDATE', payload: { id, changes: data } });
      console.log("Offline: Encomienda update queued.", id);
    }
    return;
  }
  // FIX: Remove undefined fields before sending to Firestore
  Object.keys(data).forEach(key => (data as any)[key] === undefined && delete (data as any)[key]);
  return encomiendasCollection.doc(id).update(data);
};

export const deleteEncomienda = async (id: string): Promise<void> => {
  if (!navigator.onLine) {
     if (id.startsWith('offline_')) {
      const queue = getOfflineQueue().filter(action => !(action.type === 'CREATE' && action.tempId === id));
      saveOfflineQueue(queue);
      console.log("Offline: Queued encomienda removed.", id);
    } else {
      addToOfflineQueue({ type: 'DELETE', payload: { id } });
      console.log("Offline: Encomienda deletion queued.", id);
    }
    return;
  }
  return encomiendasCollection.doc(id).delete();
};

export const updateEncomiendaStatus = async (id: string, estado: EstadoEnvio, user: string): Promise<void> => {
  const updateData: { estado: EstadoEnvio, entregoUsuario?: string } = { estado };
  if (estado === EstadoEnvio.Entregado) {
    updateData.entregoUsuario = user;
  }
  return updateEncomienda(id, updateData);
};

export const updateEncomiendaFirma = async (id: string, firma: Firma, type: 'entrega' | 'recibo'): Promise<void> => {
    const fieldToUpdate = type === 'entrega' ? 'firmaEntrega' : 'firmaRecibo';
    const data = { [fieldToUpdate]: firma };
    return updateEncomienda(id, data);
};

// --- Syncing Logic ---
export const syncOfflineChanges = async (): Promise<void> => {
    const queue = getOfflineQueue();
    if (queue.length === 0) {
        console.log("No offline changes to sync.");
        return;
    }

    console.log(`Syncing ${queue.length} offline changes...`);
    
    // We create a copy to iterate over, so we can modify the original queue if an error occurs
    const queueToProcess = [...queue]; 
    let processedCount = 0;

    for (const action of queueToProcess) {
        try {
            switch (action.type) {
                case 'CREATE':
                    // We call the online version directly
                    await addEncomienda(action.payload);
                    break;
                case 'UPDATE':
                    await updateEncomienda(action.payload.id, action.payload.changes);
                    break;
                case 'DELETE':
                    await deleteEncomienda(action.payload.id);
                    break;
            }
            processedCount++;
        } catch (error) {
            console.error("Failed to sync action, stopping sync to prevent data loss:", action, error);
            // Remove successfully processed actions from the beginning of the original queue
            const remainingQueue = getOfflineQueue().slice(processedCount);
            saveOfflineQueue(remainingQueue);
            throw new Error("Sync failed for one or more items.");
        }
    }

    // If all actions succeed, clear the queue
    saveOfflineQueue([]);
    console.log("Offline sync successful.");
};