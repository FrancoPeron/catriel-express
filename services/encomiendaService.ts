import { db } from '../firebase';
import { Encomienda, EstadoEnvio, Firma } from '../types';
import firebase from 'firebase/compat/app';

const encomiendasCollection = db.collection('encomiendas');

export const getEncomiendas = async (limit: number = 50): Promise<Encomienda[]> => {
  let query = encomiendasCollection.orderBy('numeroComprobante', 'desc');
  if (limit > 0) {
      query = query.limit(limit);
  }
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data(),
  } as Encomienda));
};

export const getEncomiendasForUser = async (userName: string): Promise<Encomienda[]> => {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const oneYearAgoTimestamp = firebase.firestore.Timestamp.fromDate(oneYearAgo);

  const recibioQuery = encomiendasCollection
    .where('recibioUsuario', '==', userName)
    .where('fechaCreacion', '>=', oneYearAgoTimestamp)
    .get();
    
  const entregoQuery = encomiendasCollection
    .where('entregoUsuario', '==', userName)
    .where('fechaCreacion', '>=', oneYearAgoTimestamp)
    .get();

  const [recibioSnapshot, entregoSnapshot] = await Promise.all([recibioQuery, entregoQuery]);

  const encomiendasMap = new Map<string, Encomienda>();
  
  recibioSnapshot.docs.forEach(doc => {
    encomiendasMap.set(doc.id, { id: doc.id, ...doc.data() } as Encomienda);
  });

  entregoSnapshot.docs.forEach(doc => {
    if (!encomiendasMap.has(doc.id)) {
      encomiendasMap.set(doc.id, { id: doc.id, ...doc.data() } as Encomienda);
    }
  });

  return Array.from(encomiendasMap.values()).sort((a, b) => b.numeroComprobante - a.numeroComprobante);
};

export const addEncomienda = async (encomienda: Omit<Encomienda, 'id' | 'numeroComprobante'>): Promise<string> => {
  // Get the latest encomienda to determine the new numeroComprobante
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

  const docRef = await encomiendasCollection.add(encomiendaConNumero);
  return docRef.id;
};

export const updateEncomienda = async (id: string, data: Partial<Encomienda>): Promise<void> => {
  return encomiendasCollection.doc(id).update(data);
};

export const deleteEncomienda = async (id: string): Promise<void> => {
  return encomiendasCollection.doc(id).delete();
};

export const updateEncomiendaStatus = async (id: string, estado: EstadoEnvio, user: string): Promise<void> => {
  const updateData: { estado: EstadoEnvio, entregoUsuario?: string } = { estado };
  if (estado === EstadoEnvio.Entregado) {
    updateData.entregoUsuario = user;
  }
  return encomiendasCollection.doc(id).update(updateData);
};

export const updateEncomiendaFirma = async (id: string, firma: Firma, type: 'entrega' | 'recibo'): Promise<void> => {
    const fieldToUpdate = type === 'entrega' ? 'firmaEntrega' : 'firmaRecibo';
    return encomiendasCollection.doc(id).update({
        [fieldToUpdate]: firma
    });
};