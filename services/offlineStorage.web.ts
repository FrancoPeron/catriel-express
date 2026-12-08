// Almacenamiento para trabajar sin conexión en la web: IndexedDB (entran muchos más datos que en localStorage).
// Lo que versiones anteriores guardaron en AsyncStorage (localStorage) se pasa a IndexedDB la primera vez que se lee.
import AsyncStorage from '@react-native-async-storage/async-storage';

const DATABASE_NAME = 'catriel-express-offline';
const STORE_NAME = 'key-value';

let databasePromise: Promise<IDBDatabase> | undefined;

const openDatabase = (): Promise<IDBDatabase> => {
  if (databasePromise) return databasePromise;

  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el almacenamiento offline.'));
    request.onblocked = () => reject(new Error('El almacenamiento offline está bloqueado por otra pestaña.'));
  }).catch(error => {
    databasePromise = undefined;
    throw error;
  });
  databasePromise = pending;
  return pending;
};

const readFromDatabase = async (key: string): Promise<string | null> => {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : null);
    request.onerror = () => reject(request.error ?? new Error('No se pudo leer el almacenamiento offline.'));
  });
};

const writeToDatabase = async (key: string, value: string): Promise<void> => {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar el almacenamiento offline.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Se canceló el guardado offline.'));
  });
};

const removeFromDatabase = async (key: string): Promise<void> => {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo borrar el almacenamiento offline.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Se canceló el borrado offline.'));
  });
};

const offlineStorage = {
  async getItem(key: string): Promise<string | null> {
    const stored = await readFromDatabase(key);
    if (stored !== null) return stored;

    const legacy = await AsyncStorage.getItem(key);
    if (legacy === null) return null;

    try {
      await writeToDatabase(key, legacy);
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.warn('No se pudo migrar la caché offline del navegador a IndexedDB:', error);
    }
    return legacy;
  },
  setItem: writeToDatabase,
  async removeItem(key: string): Promise<void> {
    await removeFromDatabase(key);
    await AsyncStorage.removeItem(key);
  },
};

export default offlineStorage;
